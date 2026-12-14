import { BRIDGE_GLOBAL_KEY, createEnvelope, DEFAULT_MOCK_CONTEXT, nextMsgId } from './envelope';
import { StandaloneTransport } from './transports/standalone';
import { MonorepoTransport } from './transports/monorepo';
import { WujieTransport } from './transports/wujie';
import { IframeTransport } from './transports/iframe';
import type { TransportAdapter } from './transports/base';
import {
  MSG_TYPE,
  type DiagEnvelope,
  type DiagHandoffContext,
  type GlobalContext,
  type HandoffOptions,
  type HandoffRecord,
  type HandoffResult,
  type LifecyclePhase,
  type NotifyLevel,
  type RequestToolOptions,
  type RpcCallPayload,
  type RuntimeMode,
  type SendToolOptions,
  type ToolClient,
  type ToolClientOptions,
  type ToolMessageHandler,
  type ToolMessagePayload,
  type ToolRpcHandler,
  type TopicHandler,
  type TopicPayload,
} from './types';

function mergeContext(base: GlobalContext, patch?: Partial<GlobalContext>): GlobalContext {
  const next: GlobalContext = { ...base };
  if (patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (typeof v === 'string') {
        next[k] = v;
      }
    }
  }
  return next;
}

export function detectRuntimeMode(): RuntimeMode {
  if (typeof window === 'undefined') return 'standalone';
  const win = window as unknown as Record<string, unknown>;
  if (win.__POWERED_BY_WUJIE__) return 'wujie';
  if (window.parent !== window) return 'iframe';
  if (win[BRIDGE_GLOBAL_KEY]) return 'monorepo';
  return 'standalone';
}

function createTransport(mode: RuntimeMode, toolId: string, options?: ToolClientOptions): TransportAdapter {
  if (mode === 'monorepo') return new MonorepoTransport(toolId);
  if (mode === 'wujie') return new WujieTransport(toolId);
  if (mode === 'iframe') return new IframeTransport(options);
  return new StandaloneTransport();
}

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function createToolClient(toolId: string, options?: ToolClientOptions): ToolClient {
  const mode = detectRuntimeMode();
  const transport = createTransport(mode, toolId, options);
  const defaultTimeout = options?.rpcTimeoutMs ?? 5000;

  let currentContext: GlobalContext = mergeContext(
    DEFAULT_MOCK_CONTEXT,
    transport.getInitialContext?.()
  );

  let currentNavParams: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    const search = new URLSearchParams(window.location.search);
    for (const [k, v] of search.entries()) {
      currentNavParams[k] = v;
    }
  }
  const initialNav = transport.getInitialNavParams?.();
  if (initialNav) {
    currentNavParams = { ...currentNavParams, ...initialNav };
  }

  const contextListeners = new Set<(ctx: GlobalContext) => void>();
  const navParamsListeners = new Set<(params: Record<string, string>) => void>();
  const lifecycleListeners = new Set<(phase: LifecyclePhase) => void>();
  const toolMessageListeners = new Map<string, Set<ToolMessageHandler>>();
  const topicListeners = new Map<string, Set<TopicHandler>>();
  const retainedTopicCache = new Map<string, { data: unknown; meta: { sourceToolId: string; topic: string; timestamp: number } }>();
  const toolRpcHandlers = new Map<string, ToolRpcHandler>();
  const pendingRpcs = new Map<string, PendingRpc>();

  let disposed = false;

  const stopTransport = transport.onMessage((envelope: DiagEnvelope) => {
    if (disposed) return;

    if (envelope.type === MSG_TYPE.CONTEXT_SYNC && envelope.payload) {
      currentContext = mergeContext(currentContext, envelope.payload as Partial<GlobalContext>);
      contextListeners.forEach((cb) => cb({ ...currentContext }));
      return;
    }

    if (envelope.type === MSG_TYPE.NAVIGATE_TOOL) {
      const nextParams = (envelope.payload as Record<string, string> | undefined) || {};
      currentNavParams = { ...nextParams };
      navParamsListeners.forEach((cb) => cb({ ...currentNavParams }));
      return;
    }

    if (envelope.type === MSG_TYPE.LIFECYCLE_EVENT && envelope.payload) {
      const phase = (envelope.payload as { phase: LifecyclePhase }).phase;
      lifecycleListeners.forEach((cb) => cb(phase));
      return;
    }

    if (envelope.type === MSG_TYPE.TOOL_MESSAGE && envelope.payload) {
      const { event, data } = envelope.payload as ToolMessagePayload;
      const meta = {
        sourceToolId: envelope.sourceToolId || 'unknown',
        event,
        timestamp: envelope.timestamp,
      };
      toolMessageListeners.get(event)?.forEach((cb) => cb(data, meta));
      toolMessageListeners.get('*')?.forEach((cb) => cb(data, meta));
      return;
    }

    if (envelope.type === MSG_TYPE.TOPIC_PUBLISH && envelope.payload) {
      const { topic, data, retain } = envelope.payload as TopicPayload;
      const meta = {
        sourceToolId: envelope.sourceToolId || 'unknown',
        topic,
        timestamp: envelope.timestamp,
      };
      if (retain) {
        retainedTopicCache.set(topic, { data, meta });
      }
      topicListeners.get(topic)?.forEach((cb) => cb(data, meta));
      topicListeners.get('*')?.forEach((cb) => cb(data, meta));
      return;
    }

    if (envelope.type === MSG_TYPE.TOOL_RPC_REQUEST && envelope.payload) {
      const { method, params } = envelope.payload as RpcCallPayload;
      const handler = toolRpcHandlers.get(method);
      const replyTarget = envelope.sourceToolId;
      const corrId = envelope.correlationId;

      if (!handler) {
        transport.sendToHost(
          createEnvelope({
            kind: 'response',
            type: MSG_TYPE.TOOL_RPC_RESPONSE,
            toolId,
            sourceToolId: toolId,
            targetToolId: replyTarget,
            correlationId: corrId,
            error: { code: 404, message: `目标工具 "${toolId}" 未注册 RPC 方法: ${method}` },
          })
        );
        return;
      }

      Promise.resolve()
        .then(() => handler(params, { sourceToolId: replyTarget || 'unknown' }))
        .then((result) => {
          if (disposed) return;
          transport.sendToHost(
            createEnvelope({
              kind: 'response',
              type: MSG_TYPE.TOOL_RPC_RESPONSE,
              toolId,
              sourceToolId: toolId,
              targetToolId: replyTarget,
              correlationId: corrId,
              payload: result,
            })
          );
        })
        .catch((err: unknown) => {
          if (disposed) return;
          const message = err instanceof Error ? err.message : String(err);
          transport.sendToHost(
            createEnvelope({
              kind: 'response',
              type: MSG_TYPE.TOOL_RPC_RESPONSE,
              toolId,
              sourceToolId: toolId,
              targetToolId: replyTarget,
              correlationId: corrId,
              error: { code: 500, message },
            })
          );
        });
      return;
    }

    if (
      (envelope.type === MSG_TYPE.TOOL_RPC_RESPONSE ||
        envelope.type === MSG_TYPE.HOST_RPC_RESPONSE) &&
      envelope.correlationId
    ) {
      const pending = pendingRpcs.get(envelope.correlationId);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingRpcs.delete(envelope.correlationId);
      if (envelope.error) {
        pending.reject(new Error(`[RPC ${envelope.error.code}] ${envelope.error.message}`));
      } else {
        pending.resolve(envelope.payload);
      }
    }
  });

  // 延迟到微任务发送握手就绪，确保 createToolClient() 之后同步注册的订阅/RPC处理器已全部就位
  queueMicrotask(() => {
    if (disposed) return;
    transport.sendToHost(
      createEnvelope({
        kind: 'event',
        type: MSG_TYPE.BRIDGE_READY,
        toolId,
        sourceToolId: toolId,
      })
    );
  });

  const client: ToolClient = {
    mode,
    toolId,
    getContext: () => ({ ...currentContext }),
    getNavParams: () => ({ ...currentNavParams }),

    onContextChange(cb) {
      contextListeners.add(cb);
      cb({ ...currentContext });
      return () => contextListeners.delete(cb);
    },

    onNavParams(cb) {
      navParamsListeners.add(cb);
      if (Object.keys(currentNavParams).length > 0) {
        cb({ ...currentNavParams });
      }
      return () => navParamsListeners.delete(cb);
    },

    onLifecycle(cb) {
      lifecycleListeners.add(cb);
      return () => lifecycleListeners.delete(cb);
    },

    navigateToTool(targetToolId, params = {}) {
      transport.sendToHost(
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.NAVIGATE_TOOL,
          toolId,
          sourceToolId: toolId,
          payload: { toolId: targetToolId, params },
        })
      );
    },

    notify(level: NotifyLevel, message: string) {
      transport.sendToHost(
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.GLOBAL_NOTIFY,
          toolId,
          sourceToolId: toolId,
          payload: { toolId, level, message },
        })
      );
    },

    openGlobalModal(title, content, meta = {}) {
      transport.sendToHost(
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.OPEN_GLOBAL_MODAL,
          toolId,
          sourceToolId: toolId,
          payload: { toolId, title, content, meta },
        })
      );
    },

    async handoffToTool(
      targetToolId: string,
      context: DiagHandoffContext,
      options?: HandoffOptions
    ): Promise<HandoffResult> {
      const enriched: DiagHandoffContext = {
        ...context,
        globalContext: context.globalContext || { ...currentContext },
      };
      const serialized = JSON.stringify(enriched);
      const useClaimCheck =
        options?.preferBackend ??
        (Boolean(
          enriched.findings ||
            enriched.filters ||
            (enriched.focus?.highlightKeys && enriched.focus.highlightKeys.length > 0)
        ) ||
          serialized.length > 1536);

      if (useClaimCheck) {
        const record = await client.requestHost<
          {
            sourceToolId: string;
            targetToolId: string;
            context: DiagHandoffContext;
            ttlSeconds?: number;
          },
          HandoffRecord
        >('workspace.createHandoff', {
          sourceToolId: toolId,
          targetToolId,
          context: enriched,
          ttlSeconds: options?.ttlSeconds,
        });

        if (options?.autoNavigate !== false) {
          client.navigateToTool(targetToolId, {
            ...(options?.extraParams || {}),
            handoffId: record.handoffId,
            fileId: record.fileId,
          });
        }
        return {
          strategy: 'claim-check',
          handoffId: record.handoffId,
          fileId: record.fileId,
          record,
        };
      }

      const inlineParams: Record<string, string> = {
        fileId: enriched.target.fileId,
        ...(enriched.focus?.traceId ? { traceId: enriched.focus.traceId } : {}),
        ...(enriched.focus?.rowRange
          ? {
              rowStart: String(enriched.focus.rowRange[0]),
              rowEnd: String(enriched.focus.rowRange[1]),
            }
          : {}),
        ...(options?.extraParams || {}),
      };
      if (options?.autoNavigate !== false) {
        client.navigateToTool(targetToolId, inlineParams);
      }
      return {
        strategy: 'inline',
        fileId: enriched.target.fileId,
      };
    },

    resolveHandoff(handoffId: string): Promise<HandoffRecord> {
      return client.requestHost<{ handoffId: string }, HandoffRecord>('workspace.getHandoff', {
        handoffId,
      });
    },

    sendToTool<T = unknown>(
      targetToolId: string,
      event: string,
      data?: T,
      sendOpts?: SendToolOptions
    ) {
      transport.sendToHost(
        createEnvelope<ToolMessagePayload<T | undefined>>({
          kind: 'event',
          type: MSG_TYPE.TOOL_MESSAGE,
          toolId,
          sourceToolId: toolId,
          targetToolId,
          deliverMode: sendOpts?.deliverMode ?? 'queue',
          payload: { event, data },
        })
      );
    },

    onToolMessage<T = unknown>(eventOrWildcard: string, handler: ToolMessageHandler<T>) {
      if (!toolMessageListeners.has(eventOrWildcard)) {
        toolMessageListeners.set(eventOrWildcard, new Set());
      }
      const bucket = toolMessageListeners.get(eventOrWildcard)!;
      const wrapped = handler as ToolMessageHandler;
      bucket.add(wrapped);
      return () => bucket.delete(wrapped);
    },

    requestTool<Req = unknown, Res = unknown>(
      targetToolId: string,
      method: string,
      params?: Req,
      reqOpts?: RequestToolOptions
    ): Promise<Res> {
      const correlationId = nextMsgId();
      const timeoutMs = reqOpts?.timeout ?? defaultTimeout;

      return new Promise<Res>((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingRpcs.delete(correlationId);
          reject(new Error(`调用工具 "${targetToolId}.${method}" 超时 (${timeoutMs}ms)`));
        }, timeoutMs);

        pendingRpcs.set(correlationId, {
          resolve: resolve as (v: unknown) => void,
          reject,
          timer,
        });

        transport.sendToHost(
          createEnvelope<RpcCallPayload<Req | undefined>>({
            kind: 'request',
            type: MSG_TYPE.TOOL_RPC_REQUEST,
            toolId,
            sourceToolId: toolId,
            targetToolId,
            deliverMode: reqOpts?.deliverMode ?? 'wake_up',
            correlationId,
            payload: { method, params },
          })
        );
      });
    },

    handleToolRequest<Req = unknown, Res = unknown>(
      method: string,
      handler: ToolRpcHandler<Req, Res>
    ) {
      toolRpcHandlers.set(method, handler as ToolRpcHandler);
      return () => {
        if (toolRpcHandlers.get(method) === (handler as ToolRpcHandler)) {
          toolRpcHandlers.delete(method);
        }
      };
    },

    publish<T = unknown>(topic: string, data?: T, pubOpts?: { retain?: boolean }) {
      transport.sendToHost(
        createEnvelope<TopicPayload<T | undefined>>({
          kind: 'event',
          type: MSG_TYPE.TOPIC_PUBLISH,
          toolId,
          sourceToolId: toolId,
          payload: { topic, data, retain: pubOpts?.retain },
        })
      );
    },

    subscribe<T = unknown>(topic: string, handler: TopicHandler<T>) {
      if (!topicListeners.has(topic)) {
        topicListeners.set(topic, new Set());
      }
      const bucket = topicListeners.get(topic)!;
      const wrapped = handler as TopicHandler;
      bucket.add(wrapped);
      if (topic === '*') {
        retainedTopicCache.forEach((cached) => wrapped(cached.data, cached.meta));
      } else {
        const cached = retainedTopicCache.get(topic);
        if (cached) wrapped(cached.data, cached.meta);
      }
      return () => bucket.delete(wrapped);
    },

    requestHost<Req = unknown, Res = unknown>(
      method: string,
      params?: Req,
      timeoutMs = defaultTimeout
    ): Promise<Res> {
      const correlationId = nextMsgId();

      return new Promise<Res>((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingRpcs.delete(correlationId);
          reject(new Error(`调用主应用 RPC "${method}" 超时 (${timeoutMs}ms)`));
        }, timeoutMs);

        pendingRpcs.set(correlationId, {
          resolve: resolve as (v: unknown) => void,
          reject,
          timer,
        });

        transport.sendToHost(
          createEnvelope<RpcCallPayload<Req | undefined>>({
            kind: 'request',
            type: MSG_TYPE.HOST_RPC_REQUEST,
            toolId,
            sourceToolId: toolId,
            correlationId,
            payload: { method, params },
          })
        );
      });
    },

    dispose() {
      disposed = true;
      stopTransport();
      contextListeners.clear();
      navParamsListeners.clear();
      lifecycleListeners.clear();
      toolMessageListeners.clear();
      topicListeners.clear();
      retainedTopicCache.clear();
      toolRpcHandlers.clear();
      pendingRpcs.forEach((p) => {
        clearTimeout(p.timer);
        p.reject(new Error('ToolClient 已销毁'));
      });
      pendingRpcs.clear();
      transport.dispose();
    },
  };

  return client;
}

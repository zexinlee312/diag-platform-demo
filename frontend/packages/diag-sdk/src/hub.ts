import { BRIDGE_GLOBAL_KEY, createEnvelope, isDiagEnvelope } from './envelope';
import {
  MSG_TYPE,
  type DiagEnvelope,
  type GlobalContext,
  type GlobalModalPayload,
  type HostConfirmParams,
  type LifecyclePhase,
  type MonorepoBridge,
  type NavigatePayload,
  type NotifyPayload,
  type PortalHub,
  type PortalHubOptions,
  type RpcCallPayload,
} from './types';

interface IframeEntry {
  refKey: string;
  toolId: string;
  element: HTMLIFrameElement;
}

const MAX_PENDING_PER_TOOL = 32;

export function initPortalHub(options: PortalHubOptions): PortalHub {
  const selfOrigin = typeof window !== 'undefined' ? window.location.origin : '*';
  const allowedList = options.allowedOrigins ?? [selfOrigin];
  const allowAnyOrigin = allowedList.includes('*');
  const allowedOrigins = new Set(allowedList);

  const monorepoListeners = new Map<string, Set<(env: DiagEnvelope) => void>>();
  const iframeEntries = new Map<string, IframeEntry>();
  const readyTools = new Set<string>();
  const pendingNavParams = new Map<string, Record<string, string>>();
  const pendingQueue = new Map<string, DiagEnvelope[]>();
  const retainedTopics = new Map<string, DiagEnvelope>();

  function enqueueEnvelope(toolId: string, envelope: DiagEnvelope): void {
    const queue = pendingQueue.get(toolId) ?? [];
    if (queue.length >= MAX_PENDING_PER_TOOL) {
      queue.shift();
    }
    queue.push(envelope);
    pendingQueue.set(toolId, queue);
  }

  function sendToToolInstance(toolId: string, envelope: DiagEnvelope): boolean {
    let delivered = false;

    const monoBucket = monorepoListeners.get(toolId);
    if (monoBucket && monoBucket.size > 0) {
      monoBucket.forEach((cb) => cb(envelope));
      delivered = true;
    }

    for (const entry of iframeEntries.values()) {
      if (entry.toolId === toolId && entry.element.contentWindow) {
        const targetOrigin = resolveIframeTargetOrigin(entry.element);
        entry.element.contentWindow.postMessage(envelope, targetOrigin);
        delivered = true;
      }
    }

    return delivered;
  }

  function resolveIframeTargetOrigin(iframe: HTMLIFrameElement): string {
    try {
      const src = iframe.getAttribute('src') || iframe.src;
      if (src) {
        const parsed = new URL(src, window.location.origin);
        return parsed.origin;
      }
    } catch {
      // fallback
    }
    return selfOrigin;
  }

  function flushPendingForTool(toolId: string): void {
    const ctxEnv = createEnvelope({
      kind: 'event',
      type: MSG_TYPE.CONTEXT_SYNC,
      toolId,
      payload: { ...options.getContext() },
    });
    sendToToolInstance(toolId, ctxEnv);

    const nav = pendingNavParams.get(toolId);
    if (nav && Object.keys(nav).length > 0) {
      sendToToolInstance(
        toolId,
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.NAVIGATE_TOOL,
          toolId,
          payload: nav,
        })
      );
    }

    for (const retained of retainedTopics.values()) {
      if (retained.sourceToolId !== toolId) {
        sendToToolInstance(toolId, retained);
      }
    }

    const queued = pendingQueue.get(toolId);
    if (queued && queued.length > 0) {
      pendingQueue.delete(toolId);
      for (const env of queued) {
        sendToToolInstance(toolId, env);
      }
    }
  }

  function routePeerEnvelope(envelope: DiagEnvelope): void {
    const targetId = envelope.targetToolId;
    if (!targetId) return;

    const deliverMode = envelope.deliverMode ?? 'queue';
    const isTargetReady =
      readyTools.has(targetId) &&
      (monorepoListeners.has(targetId) ||
        Array.from(iframeEntries.values()).some(
          (e) => e.toolId === targetId && Boolean(e.element.contentWindow)
        ));

    if (isTargetReady) {
      sendToToolInstance(targetId, envelope);
      return;
    }

    if (deliverMode === 'if_alive') {
      if (envelope.type === MSG_TYPE.TOOL_RPC_REQUEST && envelope.sourceToolId) {
        sendToToolInstance(
          envelope.sourceToolId,
          createEnvelope({
            kind: 'response',
            type: MSG_TYPE.TOOL_RPC_RESPONSE,
            toolId: targetId,
            sourceToolId: targetId,
            targetToolId: envelope.sourceToolId,
            correlationId: envelope.correlationId,
            error: { code: 404, message: `目标工具 "${targetId}" 当前未打开` },
          })
        );
      }
      return;
    }

    enqueueEnvelope(targetId, envelope);

    if (deliverMode === 'wake_up') {
      void options.onWakeUpTool?.(targetId);
    }
  }

  function broadcastTopic(envelope: DiagEnvelope): void {
    const topicPayload = envelope.payload as { topic?: string; retain?: boolean } | undefined;
    if (topicPayload?.retain && topicPayload.topic) {
      retainedTopics.set(topicPayload.topic, envelope);
    }

    const sender = envelope.sourceToolId || envelope.toolId;
    const deliveredTargets = new Set<string>();

    for (const [toolId, bucket] of monorepoListeners.entries()) {
      if (toolId === sender || bucket.size === 0) continue;
      bucket.forEach((cb) => cb(envelope));
      deliveredTargets.add(toolId);
    }

    for (const entry of iframeEntries.values()) {
      if (entry.toolId === sender || !entry.element.contentWindow) continue;
      const targetOrigin = resolveIframeTargetOrigin(entry.element);
      entry.element.contentWindow.postMessage(envelope, targetOrigin);
      deliveredTargets.add(entry.toolId);
    }
  }

  async function handleHostRpc(envelope: DiagEnvelope): Promise<void> {
    const req = envelope.payload as RpcCallPayload | undefined;
    const method = req?.method || '';
    const replyToolId = envelope.sourceToolId || envelope.toolId;

    const reply = (payload?: unknown, error?: { code: number; message: string }) => {
      sendToToolInstance(
        replyToolId,
        createEnvelope({
          kind: 'response',
          type: MSG_TYPE.HOST_RPC_RESPONSE,
          toolId: replyToolId,
          correlationId: envelope.correlationId,
          payload,
          error,
        })
      );
    };

    try {
      if (method === 'auth.getAccessToken') {
        if (options.onGetAccessToken) {
          const token = await options.onGetAccessToken(
            req?.params as { forceRefresh?: boolean } | undefined
          );
          reply(token);
        } else {
          reply({
            token: 'portal-session-cookie-delegated',
            expiresAt: Date.now() + 3600_000,
            scheme: 'Bearer',
          });
        }
        return;
      }

      if (method === 'ui.confirm') {
        if (options.onConfirm) {
          const accepted = await options.onConfirm(req?.params as HostConfirmParams);
          reply(accepted);
        } else {
          const cfg = (req?.params || {}) as HostConfirmParams;
          reply(window.confirm(`${cfg.title}\n\n${cfg.message}`));
        }
        return;
      }

      if (method === 'context.patch') {
        const partial = (req?.params || {}) as Partial<GlobalContext>;
        const next = options.onPatchContext
          ? options.onPatchContext(partial)
          : { ...options.getContext(), ...partial };
        reply(next);
        return;
      }

      if (method === 'workspace.createHandoff') {
        if (!options.onCreateHandoff) {
          reply(undefined, { code: 501, message: '主应用未实现 onCreateHandoff 处理器' });
          return;
        }
        const params = (req?.params || {}) as {
          sourceToolId?: string;
          targetToolId: string;
          context: any;
          ttlSeconds?: number;
        };
        const record = await options.onCreateHandoff({
          sourceToolId: params.sourceToolId || replyToolId,
          targetToolId: params.targetToolId,
          context: params.context,
          ttlSeconds: params.ttlSeconds,
        });
        reply(record);
        return;
      }

      if (method === 'workspace.getHandoff') {
        if (!options.onGetHandoff) {
          reply(undefined, { code: 501, message: '主应用未实现 onGetHandoff 处理器' });
          return;
        }
        const params = (req?.params || {}) as { handoffId: string };
        const record = await options.onGetHandoff({ handoffId: params.handoffId });
        reply(record);
        return;
      }

      reply(undefined, { code: 404, message: `未知 Host RPC 方法: ${method}` });
    } catch (err) {
      reply(undefined, {
        code: 500,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  function handleIncomingEnvelope(envelope: DiagEnvelope): void {
    switch (envelope.type) {
      case MSG_TYPE.BRIDGE_READY:
      case MSG_TYPE.REQUEST_CONTEXT: {
        readyTools.add(envelope.toolId);
        flushPendingForTool(envelope.toolId);
        break;
      }
      case MSG_TYPE.NAVIGATE_TOOL: {
        const payload = envelope.payload as NavigatePayload | undefined;
        if (payload?.toolId) {
          options.onNavigate?.(payload.toolId, payload.params);
        }
        break;
      }
      case MSG_TYPE.GLOBAL_NOTIFY: {
        const payload = envelope.payload as NotifyPayload | undefined;
        if (payload) {
          options.onNotify?.(payload);
        }
        break;
      }
      case MSG_TYPE.OPEN_GLOBAL_MODAL: {
        const payload = envelope.payload as GlobalModalPayload | undefined;
        if (payload) {
          options.onOpenModal?.(payload);
        }
        break;
      }
      case MSG_TYPE.TOOL_MESSAGE:
      case MSG_TYPE.TOOL_RPC_REQUEST: {
        routePeerEnvelope(envelope);
        break;
      }
      case MSG_TYPE.TOOL_RPC_RESPONSE: {
        if (envelope.targetToolId) {
          sendToToolInstance(envelope.targetToolId, envelope);
        }
        break;
      }
      case MSG_TYPE.TOPIC_PUBLISH: {
        broadcastTopic(envelope);
        break;
      }
      case MSG_TYPE.HOST_RPC_REQUEST: {
        void handleHostRpc(envelope);
        break;
      }
      default:
        break;
    }
  }

  const monorepoBridge: MonorepoBridge = {
    getContext: () => ({ ...options.getContext() }),
    sendToHost: handleIncomingEnvelope,
    registerTool(toolId, listener) {
      if (!monorepoListeners.has(toolId)) {
        monorepoListeners.set(toolId, new Set());
      }
      const bucket = monorepoListeners.get(toolId)!;
      bucket.add(listener);
      readyTools.add(toolId);
      return () => {
        bucket.delete(listener);
        if (bucket.size === 0) {
          monorepoListeners.delete(toolId);
          if (!Array.from(iframeEntries.values()).some((e) => e.toolId === toolId)) {
            readyTools.delete(toolId);
          }
        }
      };
    },
  };

  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>)[BRIDGE_GLOBAL_KEY] = monorepoBridge;
  }

  const onWindowMessage = (event: MessageEvent) => {
    if (!allowAnyOrigin && !allowedOrigins.has(event.origin)) return;
    if (!isDiagEnvelope(event.data)) return;

    // 校验消息确实来自已知已挂载的 iframe 实例，防止伪造 source
    const matched = Array.from(iframeEntries.values()).some(
      (entry) => entry.element.contentWindow === event.source
    );
    if (!matched) return;

    handleIncomingEnvelope(event.data);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('message', onWindowMessage);
  }

  return {
    registerIframe(refKey, toolId, element) {
      if (!element) {
        const prev = iframeEntries.get(refKey);
        iframeEntries.delete(refKey);
        if (prev && !Array.from(iframeEntries.values()).some((e) => e.toolId === prev.toolId)) {
          readyTools.delete(prev.toolId);
        }
        return;
      }
      iframeEntries.set(refKey, { refKey, toolId, element });
    },

    syncContext(nextCtx) {
      const snapshot = { ...nextCtx };
      for (const toolId of monorepoListeners.keys()) {
        sendToToolInstance(
          toolId,
          createEnvelope({
            kind: 'event',
            type: MSG_TYPE.CONTEXT_SYNC,
            toolId,
            payload: snapshot,
          })
        );
      }
      for (const entry of iframeEntries.values()) {
        if (!entry.element.contentWindow) continue;
        entry.element.contentWindow.postMessage(
          createEnvelope({
            kind: 'event',
            type: MSG_TYPE.CONTEXT_SYNC,
            toolId: entry.toolId,
            payload: snapshot,
          }),
          resolveIframeTargetOrigin(entry.element)
        );
      }
    },

    syncContextToIframe(refKey) {
      const entry = iframeEntries.get(refKey);
      if (!entry?.element.contentWindow) return;
      entry.element.contentWindow.postMessage(
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.CONTEXT_SYNC,
          toolId: entry.toolId,
          payload: { ...options.getContext() },
        }),
        resolveIframeTargetOrigin(entry.element)
      );
    },

    pushNavParams(toolId, params = {}) {
      pendingNavParams.set(toolId, { ...params });
      sendToToolInstance(
        toolId,
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.NAVIGATE_TOOL,
          toolId,
          payload: { ...params },
        })
      );
    },

    emitLifecycle(toolId, phase: LifecyclePhase) {
      sendToToolInstance(
        toolId,
        createEnvelope({
          kind: 'event',
          type: MSG_TYPE.LIFECYCLE_EVENT,
          toolId,
          payload: { phase },
        })
      );
    },

    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('message', onWindowMessage);
        delete (window as unknown as Record<string, unknown>)[BRIDGE_GLOBAL_KEY];
      }
      monorepoListeners.clear();
      iframeEntries.clear();
      readyTools.clear();
      pendingNavParams.clear();
      pendingQueue.clear();
      retainedTopics.clear();
    },
  };
}

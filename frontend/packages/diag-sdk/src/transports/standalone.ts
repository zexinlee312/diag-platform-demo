import { createEnvelope, DEFAULT_MOCK_CONTEXT } from '../envelope';
import {
  MSG_TYPE,
  type DiagEnvelope,
  type GlobalContext,
  type HostConfirmParams,
  type HostTokenResult,
  type NotifyPayload,
  type RpcCallPayload,
  type Unsubscribe,
} from '../types';
import type { TransportAdapter } from './base';

export class StandaloneTransport implements TransportAdapter {
  readonly mode = 'standalone' as const;
  private mockContext: GlobalContext = { ...DEFAULT_MOCK_CONTEXT };
  private readonly listeners = new Set<(envelope: DiagEnvelope) => void>();

  getInitialContext(): Partial<GlobalContext> {
    return this.mockContext;
  }

  private emitToClient(envelope: DiagEnvelope): void {
    queueMicrotask(() => {
      this.listeners.forEach((cb) => cb(envelope));
    });
  }

  sendToHost(envelope: DiagEnvelope): void {
    if (envelope.type === MSG_TYPE.NAVIGATE_TOOL) {
      const payload = envelope.payload as { toolId?: string; params?: unknown } | undefined;
      console.info(
        `[Standalone Navigate] -> ${payload?.toolId}`,
        payload?.params || {}
      );
      return;
    }

    if (envelope.type === MSG_TYPE.GLOBAL_NOTIFY) {
      const payload = envelope.payload as NotifyPayload | undefined;
      console.info(`[Standalone Notify][${payload?.level}] ${payload?.message}`);
      return;
    }

    if (envelope.type === MSG_TYPE.OPEN_GLOBAL_MODAL) {
      const payload = envelope.payload as { title?: string; content?: string } | undefined;
      window.alert(`[Standalone Modal] ${payload?.title || ''}\n\n${payload?.content || ''}`);
      return;
    }

    if (envelope.type === MSG_TYPE.HOST_RPC_REQUEST) {
      const req = envelope.payload as RpcCallPayload | undefined;
      const method = req?.method;
      let result: unknown = null;
      let error: { code: number; message: string } | undefined;

      if (method === 'auth.getAccessToken') {
        const tokenData: HostTokenResult = {
          token: 'standalone-dev-mock-token',
          expiresAt: Date.now() + 3600_000,
          scheme: 'Bearer',
        };
        result = tokenData;
      } else if (method === 'ui.confirm') {
        const cfg = (req?.params || {}) as HostConfirmParams;
        result = window.confirm(`${cfg.title || '确认'}\n\n${cfg.message || ''}`);
      } else if (method === 'context.patch') {
        const patch = (req?.params || {}) as Partial<GlobalContext>;
        this.mockContext = { ...this.mockContext, ...patch } as GlobalContext;
        result = this.mockContext;
        this.emitToClient(
          createEnvelope({
            kind: 'event',
            type: MSG_TYPE.CONTEXT_SYNC,
            toolId: envelope.toolId,
            payload: this.mockContext,
          })
        );
      } else {
        error = { code: 404, message: `Standalone 模式未实现 Host RPC: ${method}` };
      }

      this.emitToClient(
        createEnvelope({
          kind: 'response',
          type: MSG_TYPE.HOST_RPC_RESPONSE,
          toolId: envelope.toolId,
          correlationId: envelope.correlationId,
          payload: result,
          error,
        })
      );
    }
  }

  onMessage(handler: (envelope: DiagEnvelope) => void): Unsubscribe {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  dispose(): void {
    this.listeners.clear();
  }
}

import { BRIDGE_GLOBAL_KEY } from '../envelope';
import type { DiagEnvelope, GlobalContext, MonorepoBridge, Unsubscribe } from '../types';
import type { TransportAdapter } from './base';

function getBridge(): MonorepoBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as Record<string, MonorepoBridge | undefined>)[BRIDGE_GLOBAL_KEY];
}

export class MonorepoTransport implements TransportAdapter {
  readonly mode = 'monorepo' as const;
  private readonly listeners = new Set<(envelope: DiagEnvelope) => void>();
  private unregister: Unsubscribe | null = null;

  constructor(toolId: string) {
    const bridge = getBridge();
    if (bridge) {
      this.unregister = bridge.registerTool(toolId, (envelope) => {
        this.listeners.forEach((cb) => cb(envelope));
      });
    }
  }

  getInitialContext(): Partial<GlobalContext> | undefined {
    return getBridge()?.getContext();
  }

  sendToHost(envelope: DiagEnvelope): void {
    getBridge()?.sendToHost(envelope);
  }

  onMessage(handler: (envelope: DiagEnvelope) => void): Unsubscribe {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  dispose(): void {
    this.unregister?.();
    this.unregister = null;
    this.listeners.clear();
  }
}

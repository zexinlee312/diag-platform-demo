import { isDiagEnvelope } from '../envelope';
import type { DiagEnvelope, GlobalContext, Unsubscribe } from '../types';
import type { TransportAdapter } from './base';

interface WujieRuntime {
  props?: {
    context?: Partial<GlobalContext>;
    navParams?: Record<string, string>;
  };
  bus?: {
    $on: (event: string, fn: (payload: unknown) => void) => void;
    $off: (event: string, fn: (payload: unknown) => void) => void;
    $emit: (event: string, payload: unknown) => void;
  };
}

export const WUJIE_TO_HOST_EVENT = 'diag:to-host';
export const wujieToToolEvent = (toolId: string) => `diag:to-tool:${toolId}`;

function getWujie(): WujieRuntime | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { $wujie?: WujieRuntime }).$wujie;
}

/**
 * Wujie 微前端兼容适配器（即使当前工作区移除了 Wujie 子应用，SDK 仍保持对微前端的协议兼容）
 */
export class WujieTransport implements TransportAdapter {
  readonly mode = 'wujie' as const;
  private readonly toolId: string;
  private readonly listeners = new Set<(envelope: DiagEnvelope) => void>();
  private readonly boundBusHandler: (raw: unknown) => void;

  constructor(toolId: string) {
    this.toolId = toolId;
    this.boundBusHandler = (raw: unknown) => {
      if (!isDiagEnvelope(raw)) return;
      this.listeners.forEach((cb) => cb(raw));
    };
    getWujie()?.bus?.$on(wujieToToolEvent(this.toolId), this.boundBusHandler);
  }

  getInitialContext(): Partial<GlobalContext> | undefined {
    return getWujie()?.props?.context;
  }

  getInitialNavParams(): Record<string, string> | undefined {
    return getWujie()?.props?.navParams;
  }

  sendToHost(envelope: DiagEnvelope): void {
    getWujie()?.bus?.$emit(WUJIE_TO_HOST_EVENT, envelope);
  }

  onMessage(handler: (envelope: DiagEnvelope) => void): Unsubscribe {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  dispose(): void {
    getWujie()?.bus?.$off(wujieToToolEvent(this.toolId), this.boundBusHandler);
    this.listeners.clear();
  }
}

import { isDiagEnvelope } from '../envelope';
import type { DiagEnvelope, ToolClientOptions, Unsubscribe } from '../types';
import type { TransportAdapter } from './base';

export class IframeTransport implements TransportAdapter {
  readonly mode = 'iframe' as const;
  private readonly listeners = new Set<(envelope: DiagEnvelope) => void>();
  private readonly targetOrigin: string;
  private readonly allowedOrigins: Set<string>;
  private readonly allowAnyOrigin: boolean;
  private readonly boundOnMessage: (event: MessageEvent) => void;

  constructor(options?: ToolClientOptions) {
    const selfOrigin = typeof window !== 'undefined' ? window.location.origin : '*';
    const allowedList = options?.allowedHostOrigins ?? [selfOrigin];
    this.allowAnyOrigin = allowedList.includes('*');
    this.allowedOrigins = new Set(allowedList);
    this.targetOrigin = options?.targetOrigin ?? selfOrigin;

    this.boundOnMessage = (event: MessageEvent) => {
      if (typeof window !== 'undefined' && event.source !== window.parent) return;
      if (!this.allowAnyOrigin && !this.allowedOrigins.has(event.origin)) return;
      if (!isDiagEnvelope(event.data)) return;
      const env = event.data;
      this.listeners.forEach((cb) => cb(env));
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('message', this.boundOnMessage);
    }
  }

  sendToHost(envelope: DiagEnvelope): void {
    if (typeof window === 'undefined') return;
    window.parent.postMessage(envelope, this.targetOrigin);
  }

  onMessage(handler: (envelope: DiagEnvelope) => void): Unsubscribe {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('message', this.boundOnMessage);
    }
    this.listeners.clear();
  }
}

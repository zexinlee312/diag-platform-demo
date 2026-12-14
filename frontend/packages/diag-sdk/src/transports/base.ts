import type { DiagEnvelope, GlobalContext, RuntimeMode, Unsubscribe } from '../types';

export interface TransportAdapter {
  readonly mode: RuntimeMode;
  sendToHost(envelope: DiagEnvelope): void;
  onMessage(handler: (envelope: DiagEnvelope) => void): Unsubscribe;
  getInitialContext?(): Partial<GlobalContext> | undefined;
  getInitialNavParams?(): Record<string, string> | undefined;
  dispose(): void;
}

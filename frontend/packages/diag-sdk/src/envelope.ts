import {
  SDK_CHANNEL,
  SDK_VERSION,
  type DeliverMode,
  type DiagEnvelope,
  type EnvelopeKind,
  type GlobalContext,
  type RpcError,
} from './types';

export const BRIDGE_GLOBAL_KEY = '__DIAG_MONOREPO_BRIDGE__' as const;

export const DEFAULT_MOCK_CONTEXT: GlobalContext = {
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: 'light',
  operator: 'admin (standalone)',
};

let seq = 0;

export function nextMsgId(): string {
  seq += 1;
  return `diag-${Date.now().toString(36)}-${seq.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export interface CreateEnvelopeInput<T> {
  kind: EnvelopeKind;
  type: string;
  toolId: string;
  sourceToolId?: string;
  targetToolId?: string;
  deliverMode?: DeliverMode;
  correlationId?: string;
  payload?: T;
  error?: RpcError;
}

export function createEnvelope<T = unknown>(input: CreateEnvelopeInput<T>): DiagEnvelope<T> {
  return {
    channel: SDK_CHANNEL,
    version: SDK_VERSION,
    msgId: nextMsgId(),
    correlationId: input.correlationId,
    kind: input.kind,
    type: input.type,
    toolId: input.toolId,
    sourceToolId: input.sourceToolId,
    targetToolId: input.targetToolId,
    deliverMode: input.deliverMode,
    timestamp: Date.now(),
    payload: input.payload,
    error: input.error,
  };
}

export function isDiagEnvelope(raw: unknown): raw is DiagEnvelope {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<DiagEnvelope>;
  return (
    candidate.channel === SDK_CHANNEL &&
    typeof candidate.type === 'string' &&
    typeof candidate.toolId === 'string' &&
    typeof candidate.msgId === 'string'
  );
}

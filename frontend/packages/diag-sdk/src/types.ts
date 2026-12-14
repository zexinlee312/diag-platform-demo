export const SDK_CHANNEL = 'diag-bridge' as const;
export const SDK_VERSION = '2.0' as const;

export const MSG_TYPE = {
  BRIDGE_READY: 'DIAG_BRIDGE_READY',
  CONTEXT_SYNC: 'DIAG_CONTEXT_SYNC',
  NAVIGATE_TOOL: 'DIAG_NAVIGATE_TOOL',
  GLOBAL_NOTIFY: 'DIAG_GLOBAL_NOTIFY',
  OPEN_GLOBAL_MODAL: 'DIAG_OPEN_GLOBAL_MODAL',
  REQUEST_CONTEXT: 'DIAG_REQUEST_CONTEXT',
  LIFECYCLE_EVENT: 'DIAG_LIFECYCLE_EVENT',
  TOOL_MESSAGE: 'DIAG_TOOL_MESSAGE',
  TOOL_RPC_REQUEST: 'DIAG_TOOL_RPC_REQUEST',
  TOOL_RPC_RESPONSE: 'DIAG_TOOL_RPC_RESPONSE',
  TOPIC_PUBLISH: 'DIAG_TOPIC_PUBLISH',
  HOST_RPC_REQUEST: 'DIAG_HOST_RPC_REQUEST',
  HOST_RPC_RESPONSE: 'DIAG_HOST_RPC_RESPONSE',
} as const;

export type RuntimeMode = 'monorepo' | 'wujie' | 'iframe' | 'standalone';

export type DeliverMode = 'if_alive' | 'queue' | 'wake_up';

export type LifecyclePhase = 'activated' | 'deactivated' | 'beforeDestroy';

export type NotifyLevel = 'success' | 'warning' | 'info' | 'error';

export type EnvelopeKind = 'event' | 'request' | 'response';

export interface GlobalContext {
  cluster: string;
  node: string;
  timeRange: string;
  theme: 'light' | 'dark';
  operator: string;
  [key: string]: string;
}

export interface RpcError {
  code: number;
  message: string;
}

export interface DiagEnvelope<T = unknown> {
  channel: typeof SDK_CHANNEL;
  version: typeof SDK_VERSION;
  msgId: string;
  correlationId?: string;
  kind: EnvelopeKind;
  type: string;
  toolId: string;
  sourceToolId?: string;
  targetToolId?: string;
  deliverMode?: DeliverMode;
  timestamp: number;
  payload?: T;
  error?: RpcError;
}

export interface ToolMessagePayload<T = unknown> {
  event: string;
  data: T;
}

export interface ToolMessageMeta {
  sourceToolId: string;
  event: string;
  timestamp: number;
}

export interface TopicPayload<T = unknown> {
  topic: string;
  data: T;
  retain?: boolean;
}

export interface PublishOptions {
  /** 是否在 PortalHub 保留最近一次消息，供后续晚加载的工具在挂载时自动补发 */
  retain?: boolean;
}

export interface TopicMeta {
  sourceToolId: string;
  topic: string;
  timestamp: number;
}

export interface RpcCallPayload<P = unknown> {
  method: string;
  params?: P;
}

export interface SendToolOptions {
  deliverMode?: DeliverMode;
}

export interface RequestToolOptions {
  deliverMode?: DeliverMode;
  timeout?: number;
}

export interface GlobalModalPayload {
  toolId: string;
  title: string;
  content: string;
  meta?: Record<string, unknown>;
}

export interface NotifyPayload {
  toolId: string;
  level: NotifyLevel | string;
  message: string;
}

export interface NavigatePayload {
  toolId: string;
  params?: Record<string, string>;
}

export interface HostConfirmParams {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'info' | 'warning' | 'error' | 'success';
}

export interface HostTokenResult {
  token: string;
  expiresAt: number;
  scheme: 'Bearer';
}

export type Unsubscribe = () => void;

export type ToolMessageHandler<T = unknown> = (data: T, meta: ToolMessageMeta) => void;
export type TopicHandler<T = unknown> = (data: T, meta: TopicMeta) => void;
export type ToolRpcHandler<Req = unknown, Res = unknown> = (
  params: Req,
  meta: { sourceToolId: string }
) => Res | Promise<Res>;

export interface ToolClientOptions {
  /** 允许接收父窗口消息的 Origin 白名单，默认同源；可传 '*' 放开调试 */
  allowedHostOrigins?: string[];
  /** iframe postMessage targetOrigin，默认同源（可用 '*'） */
  targetOrigin?: string;
  /** RPC 默认超时时间 (ms)，默认 5000 */
  rpcTimeoutMs?: number;
}

export interface DataTargetRef {
  fileId: string;
  fileName?: string;
  format?: string;
  sizeBytes?: number;
  storageUri?: string;
  checksum?: string;
}

export interface FocusSlice {
  rowRange?: [number, number];
  timeRange?: [string, string];
  columns?: string[];
  traceId?: string;
  highlightKeys?: string[];
}

export interface FindingsSummary {
  anomalyType?: string;
  severity?: 'critical' | 'warning' | 'info';
  summary?: string;
  suspectSamples?: Array<Record<string, unknown>>;
}

export interface DiagHandoffContext {
  target: DataTargetRef;
  focus?: FocusSlice;
  filters?: Record<string, unknown>;
  findings?: FindingsSummary;
  globalContext?: Record<string, string>;
  extra?: Record<string, unknown>;
}

export interface HandoffRecord {
  handoffId: string;
  sourceToolId: string;
  targetToolId: string;
  fileId: string;
  fileName?: string | null;
  summary?: string | null;
  context: DiagHandoffContext;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface HandoffOptions {
  /** 强制走后端存证；默认包含 filters/findings 或载荷 > 1536B 时自动走 Claim-Check */
  preferBackend?: boolean;
  /** 存证后是否立即唤醒并跳转到目标工具（默认 true） */
  autoNavigate?: boolean;
  ttlSeconds?: number;
  extraParams?: Record<string, string>;
}

export interface HandoffResult {
  strategy: 'inline' | 'claim-check';
  handoffId?: string;
  fileId: string;
  record?: HandoffRecord;
}

export interface ToolClient {
  readonly mode: RuntimeMode;
  readonly toolId: string;
  getContext(): GlobalContext;
  getNavParams(): Record<string, string>;
  onContextChange(cb: (ctx: GlobalContext) => void): Unsubscribe;
  onNavParams(cb: (params: Record<string, string>) => void): Unsubscribe;
  onLifecycle(cb: (phase: LifecyclePhase) => void): Unsubscribe;
  navigateToTool(targetToolId: string, params?: Record<string, string>): void;
  notify(level: NotifyLevel, message: string): void;
  openGlobalModal(title: string, content: string, meta?: Record<string, unknown>): void;
  handoffToTool(
    targetToolId: string,
    context: DiagHandoffContext,
    options?: HandoffOptions
  ): Promise<HandoffResult>;
  resolveHandoff(handoffId: string): Promise<HandoffRecord>;
  sendToTool<T = unknown>(
    targetToolId: string,
    event: string,
    data?: T,
    options?: SendToolOptions
  ): void;
  onToolMessage<T = unknown>(eventOrWildcard: string, handler: ToolMessageHandler<T>): Unsubscribe;
  requestTool<Req = unknown, Res = unknown>(
    targetToolId: string,
    method: string,
    params?: Req,
    options?: RequestToolOptions
  ): Promise<Res>;
  handleToolRequest<Req = unknown, Res = unknown>(
    method: string,
    handler: ToolRpcHandler<Req, Res>
  ): Unsubscribe;
  publish<T = unknown>(topic: string, data?: T, options?: PublishOptions): void;
  subscribe<T = unknown>(topic: string, handler: TopicHandler<T>): Unsubscribe;
  requestHost<Req = unknown, Res = unknown>(
    method: string,
    params?: Req,
    timeoutMs?: number
  ): Promise<Res>;
  dispose(): void;
}

export interface PortalHubOptions {
  getContext: () => GlobalContext;
  allowedOrigins?: string[];
  onNavigate?: (toolId: string, params?: Record<string, string>) => void;
  onNotify?: (payload: NotifyPayload) => void;
  onOpenModal?: (payload: GlobalModalPayload) => void;
  onPatchContext?: (partial: Partial<GlobalContext>) => GlobalContext;
  onConfirm?: (params: HostConfirmParams) => Promise<boolean>;
  onGetAccessToken?: (params?: { forceRefresh?: boolean }) => Promise<HostTokenResult>;
  onCreateHandoff?: (params: {
    sourceToolId: string;
    targetToolId: string;
    context: DiagHandoffContext;
    ttlSeconds?: number;
  }) => Promise<HandoffRecord>;
  onGetHandoff?: (params: { handoffId: string }) => Promise<HandoffRecord>;
  onWakeUpTool?: (toolId: string) => void | Promise<void>;
  isToolAlive?: (toolId: string) => boolean;
}

export interface PortalHub {
  registerIframe(refKey: string, toolId: string, element: HTMLIFrameElement | null): void;
  syncContext(nextCtx: GlobalContext): void;
  syncContextToIframe(refKey: string): void;
  pushNavParams(toolId: string, params?: Record<string, string>): void;
  emitLifecycle(toolId: string, phase: LifecyclePhase): void;
  dispose(): void;
}

export interface MonorepoBridge {
  sendToHost(envelope: DiagEnvelope): void;
  registerTool(toolId: string, listener: (envelope: DiagEnvelope) => void): Unsubscribe;
  getContext(): GlobalContext;
}

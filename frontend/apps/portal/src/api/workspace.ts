import type { DiagHandoffContext, HandoffRecord } from '@diag/sdk';

interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
  requestId?: string | null;
}

export async function createWorkspaceHandoff(params: {
  sourceToolId: string;
  targetToolId: string;
  context: DiagHandoffContext;
  ttlSeconds?: number;
}): Promise<HandoffRecord> {
  const res = await fetch('/api/workspace/handoffs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body = (await res.json()) as ApiResult<HandoffRecord>;
  if (!res.ok || body.code !== 0) {
    throw new Error(body?.message || `创建分析交接失败 (HTTP ${res.status})`);
  }
  return body.data;
}

export async function fetchWorkspaceHandoff(handoffId: string): Promise<HandoffRecord> {
  const res = await fetch(`/api/workspace/handoffs/${encodeURIComponent(handoffId)}`);
  const body = (await res.json()) as ApiResult<HandoffRecord>;
  if (!res.ok || body.code !== 0) {
    throw new Error(body?.message || `读取分析交接失败 (HTTP ${res.status})`);
  }
  return body.data;
}

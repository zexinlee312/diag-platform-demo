import React, { useEffect, useState } from 'react';
import { createToolClient } from '@diag/sdk';

const client = createToolClient('tool-metrics');

const TRACE_DETAILS = {
  'tr-98f2a1': {
    totalMs: 3042,
    status: 'TIMEOUT',
    spans: [
      { name: 'ingress-envoy -> order-gateway', offset: 0, width: 98, ms: 3042, err: true },
      { name: 'order-gateway -> auth-check', offset: 2, width: 8, ms: 18, err: false },
      { name: 'order-gateway -> inventory-rpc (pool wait)', offset: 11, width: 86, ms: 3000, err: true },
    ],
  },
  'tr-71e90d': {
    totalMs: 418,
    status: 'LOCK_ERR',
    spans: [
      { name: 'payment-worker -> tx-prepare', offset: 0, width: 95, ms: 418, err: true },
      { name: 'redis-cluster -> SETNX pay:tx:882910', offset: 12, width: 78, ms: 380, err: true },
    ],
  },
};

const DEFAULT_TRACE = {
  totalMs: 145,
  status: 'OK',
  spans: [
    { name: 'api-gateway -> core-service', offset: 0, width: 92, ms: 145, err: false },
    { name: 'core-service -> mysql-read', offset: 10, width: 42, ms: 62, err: false },
    { name: 'core-service -> cache-set', offset: 56, width: 22, ms: 31, err: false },
  ],
};

export default function App() {
  const [ctx, setCtx] = useState(client.getContext());
  const [navParams, setNavParams] = useState(client.getNavParams());
  const [note, setNote] = useState('');

  useEffect(() => {
    const offCtx = client.onContextChange((next) => setCtx({ ...next }));
    const offNav = client.onNavParams((params) => setNavParams({ ...params }));
    return () => {
      offCtx();
      offNav();
    };
  }, []);

  const activeTraceId = navParams.traceId || 'tr-sample-01';
  const trace = TRACE_DETAILS[activeTraceId] || DEFAULT_TRACE;
  const isDark = ctx.theme === 'dark';

  const cardStyle = {
    background: isDark ? '#1e293b' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
  };

  return (
    <div
      style={{
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        padding: 20,
        minHeight: '100%',
        boxSizing: 'border-box',
        background: isDark ? '#0f172a' : '#f8fafc',
        color: isDark ? '#e2e8f0' : '#0f172a',
      }}
    >
      <div
        style={{
          ...cardStyle,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '12px 16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span
            style={{
              background: isDark ? '#1e3a8a' : '#eff6ff',
              color: isDark ? '#93c5fd' : '#1d4ed8',
              border: `1px solid ${isDark ? '#1d4ed8' : '#bfdbfe'}`,
              fontSize: 12,
              fontWeight: 600,
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            React 18 异构子服务 · Wujie 微前端
          </span>
          <span
            style={{
              fontSize: 12,
              padding: '3px 8px',
              borderRadius: 6,
              background: isDark ? '#334155' : '#f1f5f9',
            }}
          >
            节点: <b>{ctx.node}</b>
          </span>
          <span style={{ fontSize: 12, color: isDark ? '#94a3b8' : '#64748b' }}>
            集群: <b>{ctx.cluster}</b>
          </span>
        </div>

        <button
          onClick={() =>
            client.navigateToTool('tool-terminal', {
              presetCmd: `ping -c 3 ${ctx.node}`,
              from: 'tool-metrics',
            })
          }
          style={{
            padding: '7px 12px',
            borderRadius: 7,
            border: '1px solid #2563eb',
            background: '#2563eb',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          进入 Web 终端排查此节点 →
        </button>
      </div>

      {navParams.traceId && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 8,
            background: isDark ? '#172554' : '#dbeafe',
            color: isDark ? '#bfdbfe' : '#1e40af',
            fontSize: 13,
            marginBottom: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>
            已接收来自 <b>{navParams.from || '其他工具'}</b> 的联动定位参数：TraceID ={' '}
            <code>{navParams.traceId}</code>
            {navParams.service ? ` (服务: ${navParams.service})` : ''}
          </span>
          <button
            onClick={() => setNavParams({})}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              fontSize: 12,
              textDecoration: 'underline',
            }}
          >
            清除联动
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
        <div style={cardStyle}>
          <div style={{ fontSize: 12, color: '#64748b' }}>CPU 利用率 ({ctx.node})</div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>74.2%</div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: 12, color: '#64748b' }}>P99 请求延迟</div>
          <div style={{ fontSize: 24, fontWeight: 700, marginTop: 6, color: '#ea580c' }}>
            {trace.totalMs} ms
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: 12, color: '#64748b' }}>当前链路状态</div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              marginTop: 6,
              color: trace.status === 'OK' ? '#16a34a' : '#dc2626',
            }}
          >
            {trace.status}
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontWeight: 600, marginBottom: 12, fontSize: 14 }}>
          分布式调用链瀑布流 ({activeTraceId})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {trace.spans.map((span, idx) => (
            <div key={idx} style={{ fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontFamily: 'ui-monospace, monospace' }}>{span.name}</span>
                <span style={{ color: span.err ? '#dc2626' : '#64748b', fontWeight: 600 }}>
                  {span.ms} ms
                </span>
              </div>
              <div
                style={{
                  height: 12,
                  background: isDark ? '#0f172a' : '#f1f5f9',
                  borderRadius: 6,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: `${span.offset}%`,
                    width: `${span.width}%`,
                    height: '100%',
                    borderRadius: 6,
                    background: span.err ? '#ef4444' : '#3b82f6',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={cardStyle}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>诊断笔记（验证跨框架切换保活）</div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="在此写点排查记录，然后切回日志工具再切回来，内容不会丢失..."
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: 10,
            borderRadius: 8,
            border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
            background: isDark ? '#0f172a' : '#fff',
            color: isDark ? '#f8fafc' : '#0f172a',
            fontSize: 13,
          }}
        />
      </div>
    </div>
  );
}

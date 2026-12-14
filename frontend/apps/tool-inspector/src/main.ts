import { createToolClient, type GlobalContext, type HostTokenResult } from '@diag/sdk';

interface DiagEventRow {
  id: string;
  time: string;
  level: 'err' | 'warn';
  service: string;
  traceId: string;
  summary: string;
  suggestedCmd: string;
}

interface IncidentPayload {
  source: string;
  node: string;
  service: string;
  traceId: string;
  summary: string;
}

const EVENTS: DiagEventRow[] = [
  {
    id: 'ev-1',
    time: '14:21:08',
    level: 'err',
    service: 'order-gateway',
    traceId: 'tr-98f2a1',
    summary: 'Upstream inventory-rpc 连接池耗尽 (3000ms 超时)',
    suggestedCmd: 'netstat',
  },
  {
    id: 'ev-2',
    time: '14:21:14',
    level: 'err',
    service: 'nf-conntrack',
    traceId: 'tr-71e90d',
    summary: '内核 nf_conntrack 连接追踪表满 (96.8%)',
    suggestedCmd: 'dmesg',
  },
  {
    id: 'ev-3',
    time: '14:21:25',
    level: 'warn',
    service: 'redis-master',
    traceId: 'tr-55d82c',
    summary: 'CPU 抢占与高负载告警 (loadavg 3.12)',
    suggestedCmd: 'top',
  },
];

const client = createToolClient('tool-inspector');

const ctxInfoEl = document.getElementById('ctx-info') as HTMLElement;
const lifecycleEl = document.getElementById('lifecycle-pill') as HTMLElement;
const navBannerEl = document.getElementById('nav-banner') as HTMLElement;
const eventTbody = document.getElementById('event-tbody') as HTMLElement;
const rpcResultEl = document.getElementById('rpc-result') as HTMLElement;
const commLogEl = document.getElementById('comm-log') as HTMLElement;

let currentCtx: GlobalContext = client.getContext();
let inspectedCount = EVENTS.length;

function appendCommLog(text: string): void {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  commLogEl.textContent = `[${ts}] ${text}\n` + commLogEl.textContent;
}

function renderEvents(): void {
  eventTbody.innerHTML = '';
  for (const ev of EVENTS) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${ev.time}</td>
      <td><span class="badge ${ev.level}">${ev.level.toUpperCase()}</span></td>
      <td><b>${ev.service}</b><br/><span style="opacity:0.75">[${currentCtx.node}] ${ev.summary}</span></td>
      <td></td>
    `;
    const actionWrap = document.createElement('div');
    actionWrap.style.display = 'flex';
    actionWrap.style.gap = '6px';
    actionWrap.style.flexWrap = 'wrap';

    const btnWake = document.createElement('button');
    btnWake.textContent = `执行 ${ev.suggestedCmd}`;
    btnWake.addEventListener('click', () => {
      client.sendToTool(
        'tool-terminal',
        'RUN_DIAG_CMD',
        { cmd: ev.suggestedCmd, traceId: ev.traceId, from: 'tool-inspector' },
        { deliverMode: 'wake_up' }
      );
      appendCommLog(
        `已通过 sendToTool(wake_up) 向 iframe#2(tool-terminal) 发送指令 "${ev.suggestedCmd}"`
      );
      client.notify('info', `已向 Web 终端发送跨 iframe 排查指令: ${ev.suggestedCmd}`);
    });

    const btnHandoff = document.createElement('button');
    btnHandoff.className = 'primary';
    btnHandoff.textContent = '交接文件切片分析 (Handoff → B)';
    btnHandoff.addEventListener('click', async () => {
      rpcResultEl.textContent = '正在向 Workspace 后端存证分析上下文并移交至 Web 诊断终端...';
      try {
        const res = await client.handoffToTool(
          'tool-terminal',
          {
            target: {
              fileId: `file_parquet_${ev.id}_20261214`,
              fileName: `${ev.service}_${ev.traceId}.parquet`,
              format: 'parquet',
              sizeBytes: 482344960,
              storageUri: `s3://diag-lake/${currentCtx.cluster}/${ev.service}.parquet`,
            },
            focus: {
              rowRange: [1200, 1500],
              columns: ['timestamp', 'upstream_addr', 'pool_wait_ms', 'status'],
              traceId: ev.traceId,
              highlightKeys: [ev.service, ev.suggestedCmd],
            },
            filters: {
              cluster: currentCtx.cluster,
              node: currentCtx.node,
              severity: ev.level.toUpperCase(),
            },
            findings: {
              anomalyType: ev.service,
              severity: ev.level === 'err' ? 'critical' : 'warning',
              summary: ev.summary,
              suspectSamples: [
                { row: 1204, node: currentCtx.node, latencyMs: 3002, msg: ev.summary },
                { row: 1389, node: currentCtx.node, latencyMs: 2840, msg: `suggested=${ev.suggestedCmd}` },
              ],
            },
          },
          { extraParams: { presetCmd: ev.suggestedCmd, from: 'tool-inspector' } }
        );
        rpcResultEl.textContent = JSON.stringify(res, null, 2);
        appendCommLog(
          `[Claim-Check 存证交接] handoffId=${res.handoffId} (strategy=${res.strategy}, fileId=${res.fileId}) → 已唤起 tool-terminal`
        );
        client.notify('success', `已生成分析交接句柄 ${res.handoffId} 并移交 Web 终端`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        rpcResultEl.textContent = `Handoff 失败: ${msg}`;
        appendCommLog(`Handoff 失败: ${msg}`);
      }
    });

    actionWrap.appendChild(btnHandoff);
    actionWrap.appendChild(btnWake);
    tr.lastElementChild?.appendChild(actionWrap);
    eventTbody.appendChild(tr);
  }
}

client.onContextChange((ctx) => {
  currentCtx = ctx;
  document.body.classList.toggle('dark', ctx.theme === 'dark');
  ctxInfoEl.textContent = `运行模式: ${client.mode} | 集群: ${ctx.cluster} | 节点: ${ctx.node} | 窗口: ${ctx.timeRange}`;
  renderEvents();
});

client.onNavParams((params) => {
  if (Object.keys(params).length > 0) {
    navBannerEl.style.display = 'block';
    navBannerEl.textContent = `收到跨工具联动参数: ${JSON.stringify(params)}`;
    appendCommLog(`收到 navParams: ${JSON.stringify(params)}`);
  }
});

client.onLifecycle((phase) => {
  lifecycleEl.textContent = `状态: ${phase}`;
  appendCommLog(`宿主生命周期变更: ${phase}`);
});

// 响应来自另一个 iframe (tool-terminal) 或 Monorepo 工具的 RPC 查询
client.handleToolRequest<undefined, Record<string, unknown>>(
  'GET_INSPECTOR_SUMMARY',
  (_params, meta) => {
    appendCommLog(`收到来自 [${meta.sourceToolId}] 的 RPC 请求: GET_INSPECTOR_SUMMARY`);
    return {
      toolId: 'tool-inspector',
      activeNode: currentCtx.node,
      inspectedEvents: inspectedCount,
      latestTrace: EVENTS[0].traceId,
      topAlert: EVENTS[1].summary,
    };
  }
);

client.onToolMessage<Record<string, unknown>>('*', (data, meta) => {
  appendCommLog(`收到来自 [${meta.sourceToolId}] 的点对点消息 (${meta.event}): ${JSON.stringify(data)}`);
});

client.subscribe<IncidentPayload>('diag:incident', (data, meta) => {
  appendCommLog(
    `收到 Pub/Sub 广播 [${meta.topic}] 来自 ${meta.sourceToolId}: ${data.service} @ ${data.node} (${data.summary})`
  );
});

document.getElementById('btn-rpc-terminal')?.addEventListener('click', async () => {
  rpcResultEl.textContent = '正在向 iframe#2 (tool-terminal) 发起 RPC 请求...';
  try {
    const res = await client.requestTool<undefined, Record<string, unknown>>(
      'tool-terminal',
      'GET_TERMINAL_STATE',
      undefined,
      { deliverMode: 'wake_up', timeout: 6000 }
    );
    rpcResultEl.textContent = JSON.stringify(res, null, 2);
    appendCommLog(`RPC 成功收到 tool-terminal(iframe#2) 响应: ${JSON.stringify(res)}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    rpcResultEl.textContent = `RPC 失败: ${msg}`;
    appendCommLog(`RPC 调用失败: ${msg}`);
  }
});

document.getElementById('btn-pub-incident')?.addEventListener('click', () => {
  const payload: IncidentPayload = {
    source: 'tool-inspector',
    node: currentCtx.node,
    service: EVENTS[0].service,
    traceId: EVENTS[0].traceId,
    summary: EVENTS[0].summary,
  };
  client.publish('diag:incident', payload, { retain: true });
  appendCommLog(`已向全平台发布 Topic [diag:incident]: ${payload.traceId}`);
  client.notify('warning', `已向全部在线工具广播故障上下文 (${payload.traceId})`);
});

document.getElementById('btn-host-patch')?.addEventListener('click', async () => {
  const nextNode =
    currentCtx.node === 'node-k8s-worker-04' ? 'node-k8s-worker-09' : 'node-k8s-worker-04';
  const nextCtx = await client.requestHost<{ node: string }, GlobalContext>('context.patch', {
    node: nextNode,
  });
  appendCommLog(`通过 Host RPC (context.patch) 已将全局节点切换为: ${nextCtx.node}`);
});

document.getElementById('btn-host-token')?.addEventListener('click', async () => {
  const confirmed = await client.requestHost<
    { title: string; message: string; type: 'info' },
    boolean
  >('ui.confirm', {
    title: 'Host RPC 确认',
    message: '确认通过主应用安全通道获取托管访问令牌吗？',
    type: 'info',
  });
  if (!confirmed) {
    appendCommLog('用户取消了 ui.confirm');
    return;
  }
  const tokenInfo = await client.requestHost<undefined, HostTokenResult>('auth.getAccessToken');
  rpcResultEl.textContent = JSON.stringify(tokenInfo, null, 2);
  appendCommLog(`通过 Host RPC 获取到令牌 (${tokenInfo.scheme})`);
});

document.getElementById('btn-clear-log')?.addEventListener('click', () => {
  commLogEl.textContent = '';
});

appendCommLog(`iframe#1 (tool-inspector) 已就绪，SDK 模式: ${client.mode}`);

import { createToolClient, type GlobalContext } from '@diag/sdk';

const client = createToolClient('tool-terminal');
const outputEl = document.getElementById('output') as HTMLElement;
const promptEl = document.getElementById('prompt') as HTMLElement;
const ctxInfoEl = document.getElementById('ctx-info') as HTMLElement;
const handoffCardEl = document.getElementById('handoff-card') as HTMLElement;
const cmdInput = document.getElementById('cmd') as HTMLInputElement;
const form = document.getElementById('cmd-form') as HTMLFormElement;

let currentCtx: GlobalContext = client.getContext();
const startedAt = Date.now();
let commandCount = 0;
let lastCommand = '';
let lastResolvedHandoffId = '';
let lastCmdSignature = '';

function appendLine(text: string): void {
  outputEl.textContent += (outputEl.textContent ? '\n' : '') + text;
  outputEl.scrollTop = outputEl.scrollHeight;
}

function runCommand(raw: string): void {
  const cmd = raw.trim();
  if (!cmd) return;
  commandCount += 1;
  lastCommand = cmd;
  appendLine(`${promptEl.textContent} ${cmd}`);

  if (cmd === 'clear') {
    outputEl.textContent = '';
    return;
  }
  if (cmd === 'help') {
    appendLine('可用诊断命令: help, top, netstat, dmesg, ping -c 3 <node>, clear');
    return;
  }
  if (cmd === 'top') {
    appendLine(
      `top - 14:22:10 up 42 days, load average: 3.12, 2.84, 2.41\n` +
        `PID   USER   %CPU  %MEM  COMMAND\n` +
        `1842  app    62.4  18.2  order-gateway --cluster=${currentCtx.cluster}\n` +
        `2091  redis  14.8  24.1  redis-server *:6379`
    );
    return;
  }
  if (cmd === 'netstat') {
    appendLine(
      `Active Internet connections on ${currentCtx.node}:\n` +
        `tcp  0  0  10.24.8.12:8080   10.24.9.33:54120  ESTABLISHED\n` +
        `tcp  0  1  10.24.8.12:39210  10.24.5.18:6379   SYN_SENT (retrying)`
    );
    return;
  }
  if (cmd.startsWith('ping')) {
    appendLine(
      `PING ${currentCtx.node} (10.24.8.12): 56 data bytes\n` +
        `64 bytes from 10.24.8.12: icmp_seq=0 ttl=64 time=0.31 ms\n` +
        `64 bytes from 10.24.8.12: icmp_seq=1 ttl=64 time=0.28 ms`
    );
    return;
  }
  if (cmd === 'dmesg') {
    appendLine(`[192831.44] nf_conntrack: table full, dropping packet on ${currentCtx.node}`);
    return;
  }
  appendLine(`sh: ${cmd}: command simulated (try "help")`);
}

appendLine(`[iframe #2 独立终端已就绪] 运行模式: ${client.mode}`);

client.onContextChange((ctx) => {
  currentCtx = ctx;
  document.body.classList.toggle('dark', ctx.theme === 'dark');
  promptEl.textContent = `root@${ctx.node}:~$`;
  ctxInfoEl.textContent = `集群: ${ctx.cluster} | 节点: ${ctx.node} | 通信通道: DiagEnvelope v2`;
});

client.onNavParams(async (params) => {
  if (params.handoffId && params.handoffId !== lastResolvedHandoffId) {
    lastResolvedHandoffId = params.handoffId;
    try {
      const record = await client.resolveHandoff(params.handoffId);
      const { target, focus, findings, filters } = record.context;
      const sizeMb = target.sizeBytes ? `${(target.sizeBytes / 1024 / 1024).toFixed(1)} MB` : '未知';
      handoffCardEl.style.display = 'block';
      handoffCardEl.innerHTML =
        `<b>[Claim-Check 分析现场已从 PostgreSQL 还原]</b> ` +
        `句柄: <code>${record.handoffId}</code> · 来源: <code>${record.sourceToolId}</code> · ` +
        `文件: <code>${target.fileName || target.fileId}</code> (${sizeMb})` +
        `<pre>${JSON.stringify({ target, focus, filters, findings }, null, 2)}</pre>`;
      appendLine(
        `\n[Claim-Check 还原成功] handoffId=${record.handoffId} | fileId=${record.fileId} | range=${JSON.stringify(
          focus?.rowRange || []
        )} | 结论=${findings?.summary || ''}`
      );
    } catch (err) {
      appendLine(
        `\n[Claim-Check 还原失败] ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }
  if (params.presetCmd) {
    const sig = `${params.handoffId || ''}:${params.presetCmd}`;
    if (sig !== lastCmdSignature) {
      lastCmdSignature = sig;
      appendLine(`\n[收到来自 ${params.from || '平台'} 的联动参数命令]`);
      runCommand(params.presetCmd);
    }
  }
});

// 接收来自 iframe#1 (tool-inspector) 或 Monorepo 工具的点对点命令
client.onToolMessage<{ cmd: string; traceId?: string; from?: string }>(
  'RUN_DIAG_CMD',
  (payload, meta) => {
    appendLine(
      `\n[跨应用点对点消息] 来自 ${meta.sourceToolId}${payload.traceId ? ` (Trace: ${payload.traceId})` : ''}`
    );
    if (payload.cmd) {
      runCommand(payload.cmd);
    }
  }
);

// 接收跨应用 Pub/Sub 广播告警
client.subscribe<{ source?: string; node?: string; service?: string; summary?: string }>(
  'diag:incident',
  (data, meta) => {
    appendLine(
      `\n[Pub/Sub 广播: ${meta.topic}] 来自 ${meta.sourceToolId} -> ${data.service || ''} @ ${data.node || ''}: ${data.summary || ''}`
    );
  }
);

// 响应 iframe#1 (tool-inspector) 的跨 iframe RPC 查询
client.handleToolRequest<undefined, Record<string, unknown>>(
  'GET_TERMINAL_STATE',
  (_params, meta) => {
    appendLine(`\n[收到来自 ${meta.sourceToolId} 的 RPC 查询: GET_TERMINAL_STATE]`);
    return {
      toolId: 'tool-terminal',
      mode: client.mode,
      cluster: currentCtx.cluster,
      node: currentCtx.node,
      cwd: '/var/log/diag',
      commandCount,
      lastCommand: lastCommand || '(none)',
      uptimeSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
    };
  }
);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = cmdInput.value;
  cmdInput.value = '';
  runCommand(val);
});

document.getElementById('btn-top')?.addEventListener('click', () => runCommand('top'));
document.getElementById('btn-netstat')?.addEventListener('click', () => runCommand('netstat'));

document.getElementById('btn-rpc-inspector')?.addEventListener('click', async () => {
  appendLine('\n[正在发起跨 iframe RPC -> tool-inspector.GET_INSPECTOR_SUMMARY ...]');
  try {
    const summary = await client.requestTool<undefined, Record<string, unknown>>(
      'tool-inspector',
      'GET_INSPECTOR_SUMMARY',
      undefined,
      { deliverMode: 'wake_up', timeout: 6000 }
    );
    appendLine(`[RPC 响应来自 tool-inspector]\n${JSON.stringify(summary, null, 2)}`);
  } catch (err) {
    appendLine(`[RPC 失败] ${err instanceof Error ? err.message : String(err)}`);
  }
});

document.getElementById('btn-pub-alert')?.addEventListener('click', () => {
  client.publish(
    'diag:incident',
    {
      source: 'tool-terminal',
      node: currentCtx.node,
      service: 'kernel-net',
      traceId: 'tr-term-991',
      summary: `终端在 ${currentCtx.node} 捕获到 SYN_SENT 重传堆积`,
    },
    { retain: true }
  );
  appendLine(`\n[已通过 Pub/Sub 广播终端告警到所有在线工具]`);
  client.notify('warning', `Web 终端已向全平台广播告警 (${currentCtx.node})`);
});

document.getElementById('btn-modal')?.addEventListener('click', () => {
  client.openGlobalModal(
    `节点诊断快照 (${currentCtx.node})`,
    `该弹窗由 iframe 子工具通过 DiagEnvelope 请求「统一应用中心基座」在顶层弹出，从而覆盖左侧菜单与顶部栏，解决 iframe 遮罩层受限痛点。\n\n当前采集摘要：\n- 集群: ${currentCtx.cluster}\n- 节点: ${currentCtx.node}\n- 窗口: ${currentCtx.timeRange}\n- 终端已执行命令数: ${commandCount}`
  );
});

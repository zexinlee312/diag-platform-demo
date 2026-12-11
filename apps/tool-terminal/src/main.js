import { createToolClient } from '@diag/sdk';

const client = createToolClient('tool-terminal');
const outputEl = document.getElementById('output');
const promptEl = document.getElementById('prompt');
const ctxInfoEl = document.getElementById('ctx-info');
const cmdInput = document.getElementById('cmd');
const form = document.getElementById('cmd-form');

let currentCtx = client.getContext();

function appendLine(text) {
  outputEl.textContent += (outputEl.textContent ? '\n' : '') + text;
  outputEl.scrollTop = outputEl.scrollHeight;
}

function runCommand(raw) {
  const cmd = raw.trim();
  if (!cmd) return;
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

appendLine(`[iframe 独立终端已就绪] 运行模式: ${client.mode}`);

client.onContextChange((ctx) => {
  currentCtx = ctx;
  document.body.classList.toggle('dark', ctx.theme === 'dark');
  promptEl.textContent = `root@${ctx.node}:~$`;
  ctxInfoEl.textContent = `集群: ${ctx.cluster} | 节点: ${ctx.node} | 通信通道: postMessage`;
});

client.onNavParams((params) => {
  if (params.presetCmd) {
    appendLine(`\n[收到来自 ${params.from || '平台'} 的联动命令]`);
    runCommand(params.presetCmd);
  }
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = cmdInput.value;
  cmdInput.value = '';
  runCommand(val);
});

document.getElementById('btn-top').addEventListener('click', () => runCommand('top'));
document.getElementById('btn-netstat').addEventListener('click', () => runCommand('netstat'));
document.getElementById('btn-modal').addEventListener('click', () => {
  client.openGlobalModal(
    `节点诊断快照 (${currentCtx.node})`,
    `该弹窗由 iframe 子工具通过 postMessage 请求「统一应用中心基座」在顶层弹出，从而完美覆盖左侧菜单与顶部栏，解决 iframe 遮罩层受限痛点。\n\n当前采集摘要：\n- 集群: ${currentCtx.cluster}\n- 节点: ${currentCtx.node}\n- 窗口: ${currentCtx.timeRange}`
  );
});

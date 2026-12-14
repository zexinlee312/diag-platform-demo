<template>
  <div class="health-app" :class="{ dark: ctx.theme === 'dark' }">
    <div class="tool-banner">
      <div class="banner-left">
        <span class="tech-tag mono-pkg">Vue 3 Monorepo 子包 · 源码直引懒加载</span>
        <span class="runtime-tag">运行模式: {{ client.mode }}</span>
        <span class="ctx-pill">集群: <b>{{ ctx.cluster }}</b></span>
        <span class="ctx-pill">节点: <b>{{ ctx.node }}</b></span>
        <span class="ctx-pill">窗口: <b>{{ ctx.timeRange }}</b></span>
      </div>
      <div class="banner-actions">
        <button class="btn-secondary" @click="openSummaryModal">生成体检报告弹窗</button>
        <button class="btn-secondary" @click="broadcastIncident">向双 iframe 广播异常</button>
        <button class="btn-secondary" @click="wakeTerminalCheck">唤醒终端核查 dmesg</button>
        <button class="btn-primary" @click="jumpToInspector">联动事件抓包台 (iframe#1) →</button>
      </div>
    </div>

    <div v-if="lastIncident" class="incident-box">
      <span>
        <b>[收到 Pub/Sub 跨容器广播]</b> 来自 <code>{{ lastIncident.source }}</code> ·
        {{ lastIncident.service }} @ {{ lastIncident.node }}：{{ lastIncident.summary }}
      </span>
      <button class="clear-btn" @click="lastIncident = null">清除</button>
    </div>

    <div class="hint-box">
      本工具以 <code>packages/tool-health</code> Monorepo 子包形式被基座异步懒加载（无独立端口、无沙箱开销），通过 <code>&lt;KeepAlive&gt;</code> 保活，同时使用统一 <code>@diag/sdk</code> (TS v2) 与两个独立 <code>iframe</code> 工具（事件抓包台、Web 终端）实时互通。
    </div>

    <div class="check-grid">
      <label
        v-for="item in checklist"
        :key="item.id"
        class="check-card"
        :class="{ checked: item.checked }"
      >
        <div class="check-top">
          <input type="checkbox" v-model="item.checked" />
          <span class="check-title">{{ item.title }}</span>
          <span class="status-pill" :class="item.status">{{ item.statusText }}</span>
        </div>
        <div class="check-detail">{{ item.detail }} (目标: {{ ctx.node }})</div>
      </label>
    </div>

    <div class="note-card">
      <div class="note-label">人工复核备注（验证 Monorepo KeepAlive 保活）</div>
      <input
        v-model="remark"
        class="note-input"
        placeholder="输入复核备注，切换其他 iframe 工具再切回，内容保持不变..."
      />
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { createToolClient } from '@diag/sdk';

// 组件名与注册表 tool.id 一致，方便基座 <KeepAlive :include="..."> 精准缓存与释放
defineOptions({
  name: 'tool-health',
});

const client = createToolClient('tool-health');
const ctx = ref(client.getContext());
const remark = ref('');
const lastIncident = ref(null);

const checklist = reactive([
  {
    id: 'cpu',
    title: 'CPU 负载 & Steal 时间检查',
    status: 'ok',
    statusText: '健康 (74.2%)',
    detail: '15m loadavg 3.12 / 8 cores，无明显宿主机抢占',
    checked: true,
  },
  {
    id: 'mem',
    title: '内存与 OOM Kill 风险检查',
    status: 'warn',
    statusText: '偏高 (84.6%)',
    detail: 'redis-server RSS 占比持续上升，建议关注淘汰策略',
    checked: true,
  },
  {
    id: 'fd',
    title: '文件句柄 (ulimit / open_files)',
    status: 'ok',
    statusText: '健康 (12%)',
    detail: '已使用 8,120 / 65,535',
    checked: false,
  },
  {
    id: 'conntrack',
    title: '内核 nf_conntrack 连接追踪表',
    status: 'err',
    statusText: '告警 (96.8%)',
    detail: '检测到丢包风险，建议联动事件抓包台或终端核查连接状态',
    checked: false,
  },
]);

function jumpToInspector() {
  client.navigateToTool('tool-inspector', {
    from: 'tool-health',
    focus: 'conntrack',
  });
  client.notify('info', `已从 Monorepo 体检工具联动跳转至事件抓包台 (${ctx.value.node})`);
}

function broadcastIncident() {
  const payload = {
    source: 'tool-health (Monorepo)',
    node: ctx.value.node,
    service: 'nf-conntrack',
    traceId: 'tr-health-01',
    summary: '体检发现 conntrack 表占用达 96.8%，请联动排查',
  };
  client.publish('diag:incident', payload, { retain: true });
  client.notify('warning', `已向全部 iframe 工具广播 conntrack 告警 (${ctx.value.node})`);
}

function wakeTerminalCheck() {
  client.sendToTool(
    'tool-terminal',
    'RUN_DIAG_CMD',
    { cmd: 'dmesg', traceId: 'tr-health-01', from: 'tool-health' },
    { deliverMode: 'wake_up' }
  );
  client.notify('success', `已唤醒 iframe Web 终端执行 dmesg 核查`);
}

function openSummaryModal() {
  const checkedNames = checklist.filter((i) => i.checked).map((i) => `- [x] ${i.title}: ${i.statusText}`);
  client.openGlobalModal(
    `节点健康体检摘要 (${ctx.value.node})`,
    `接入模式: Monorepo 本地子包 (${client.mode})\n集群: ${ctx.value.cluster}\n备注: ${remark.value || '(无)'}\n\n已勾选核验项:\n${
      checkedNames.length > 0 ? checkedNames.join('\n') : '(暂未勾选)'
    }`
  );
}

let stopContext = null;
let stopTopic = null;

onMounted(() => {
  stopContext = client.onContextChange((next) => {
    ctx.value = next;
  });
  stopTopic = client.subscribe('diag:incident', (data) => {
    lastIncident.value = data;
  });
});

onUnmounted(() => {
  stopContext?.();
  stopTopic?.();
  client.dispose();
});
</script>

<style scoped>
.health-app {
  font-family: 'Roboto', 'PingFang SC', 'Microsoft YaHei', Arial, sans-serif;
  padding: 24px;
  min-height: 100%;
  box-sizing: border-box;
  background: var(--md-sys-color-background, #ffffff);
  color: var(--md-sys-color-on-surface, #1f1f1f);
}
.tool-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px;
  border-radius: var(--md-sys-shape-corner-medium, 12px);
  background: var(--md-sys-color-surface, #f8f9fa);
  border: 1px solid var(--md-sys-color-outline-variant, #f1f3f4);
  margin-bottom: 16px;
}
.banner-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tech-tag.mono-pkg {
  background: var(--md-sys-color-secondary-container, #e8def8);
  color: var(--md-sys-color-on-secondary-container, #1d192b);
  font-size: 12px;
  font-weight: 500;
  padding: 3px 10px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
}
.runtime-tag {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #444746);
  padding: 3px 10px;
  background: var(--md-sys-color-surface-container, #f3f5f6);
  border-radius: var(--md-sys-shape-corner-small, 8px);
}
.ctx-pill {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #444746);
}
.banner-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.btn-secondary {
  padding: 7px 14px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
  border: 1px solid var(--md-sys-color-outline, #e0e2e0);
  background: var(--md-sys-color-background, #ffffff);
  color: var(--md-sys-color-on-surface, #1f1f1f);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
}
.btn-primary {
  padding: 7px 14px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
  border: none;
  background: var(--md-sys-color-primary, #0b57d0);
  color: var(--md-sys-color-on-primary, #ffffff);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
}
.incident-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: var(--md-sys-shape-corner-medium, 12px);
  background: var(--m3-warning-container, #ffeedc);
  color: var(--m3-on-warning-container, #5c3000);
  font-size: 12px;
  margin-bottom: 14px;
}
.clear-btn {
  background: transparent;
  border: 1px solid currentColor;
  color: inherit;
  border-radius: 9999px;
  padding: 2px 10px;
  font-size: 11px;
  cursor: pointer;
}
.hint-box {
  padding: 12px 16px;
  border-radius: var(--md-sys-shape-corner-medium, 12px);
  background: var(--md-sys-color-primary-container, #d3e3fd);
  color: var(--md-sys-color-on-primary-container, #041e49);
  font-size: 12px;
  line-height: 1.6;
  margin-bottom: 16px;
}
.check-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.check-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: var(--md-sys-color-surface, #f8f9fa);
  border: 1px solid var(--md-sys-color-outline-variant, #f1f3f4);
  border-radius: var(--md-sys-shape-corner-medium, 12px);
  padding: 14px;
  cursor: pointer;
}
.check-card.checked {
  border-color: var(--md-sys-color-primary, #0b57d0);
  background: var(--md-sys-color-surface-container, #f3f5f6);
}
.check-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.check-title {
  font-weight: 500;
  font-size: 13px;
  flex: 1;
}
.status-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: var(--md-sys-shape-corner-full, 9999px);
}
.status-pill.ok {
  background: var(--m3-success-container, #e6f4ea);
  color: var(--m3-on-success-container, #0d652d);
}
.status-pill.warn {
  background: var(--m3-warning-container, #ffeedc);
  color: var(--m3-on-warning-container, #5c3000);
}
.status-pill.err {
  background: var(--md-sys-color-error-container, #fce8e6);
  color: var(--m3-on-error-container, #8c1d18);
}
.check-detail {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant, #444746);
  padding-left: 22px;
}
.note-card {
  background: var(--md-sys-color-surface, #f8f9fa);
  border: 1px solid var(--md-sys-color-outline-variant, #f1f3f4);
  border-radius: var(--md-sys-shape-corner-medium, 12px);
  padding: 14px;
}
.note-label {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 8px;
}
.note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border-radius: var(--md-sys-shape-corner-small, 8px);
  border: 1px solid var(--md-sys-color-outline, #e0e2e0);
  font-size: 13px;
  background: var(--md-sys-color-background, #ffffff);
  color: var(--md-sys-color-on-surface, #1f1f1f);
}
</style>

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
        <button class="btn-primary" @click="jumpToLogs">联动排查节点日志 →</button>
      </div>
    </div>

    <div class="hint-box">
      本工具直接以 <code>packages/tool-health</code> 源码包形式被基座异步懒加载（无独立端口、无沙箱开销），通过 <code>&lt;KeepAlive&gt;</code> 保活。未来如需独立团队发版，只需套一层入口移至 <code>apps/</code> 并将注册表改为 <code>wujie</code>，业务代码无需改动。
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
        placeholder="输入复核备注，切换其他微前端或 iframe 工具再切回，内容保持不变..."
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
    detail: '检测到丢包风险，建议联动日志或终端核查连接状态',
    checked: false,
  },
]);

function jumpToLogs() {
  client.navigateToTool('tool-log', {
    from: 'tool-health',
    focus: 'conntrack',
  });
  client.notify('info', `已从节点体检联动跳转至日志检索 (${ctx.value.node})`);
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
onMounted(() => {
  stopContext = client.onContextChange((next) => {
    ctx.value = next;
  });
});

onUnmounted(() => {
  if (stopContext) stopContext();
});
</script>

<style scoped>
.health-app {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 20px;
  min-height: 100%;
  box-sizing: border-box;
  background: #f8fafc;
  color: #0f172a;
}
.health-app.dark {
  background: #0f172a;
  color: #e2e8f0;
}
.tool-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  margin-bottom: 14px;
}
.dark .tool-banner {
  background: #1e293b;
  border-color: #334155;
}
.banner-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tech-tag.mono-pkg {
  background: #f3e8ff;
  color: #6b21a8;
  border: 1px solid #d8b4fe;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}
.dark .tech-tag.mono-pkg {
  background: #3b0764;
  color: #e9d5ff;
  border-color: #6b21a8;
}
.runtime-tag {
  font-size: 12px;
  color: #64748b;
  padding: 3px 8px;
  background: #f1f5f9;
  border-radius: 6px;
}
.dark .runtime-tag {
  background: #334155;
  color: #cbd5e1;
}
.ctx-pill {
  font-size: 12px;
  color: #475569;
}
.dark .ctx-pill {
  color: #94a3b8;
}
.banner-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.btn-secondary {
  padding: 7px 12px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #1e293b;
  cursor: pointer;
  font-size: 12px;
}
.dark .btn-secondary {
  background: #334155;
  border-color: #475569;
  color: #f8fafc;
}
.btn-primary {
  padding: 7px 12px;
  border-radius: 7px;
  border: 1px solid #7e22ce;
  background: #7e22ce;
  color: #fff;
  cursor: pointer;
  font-size: 12px;
}
.hint-box {
  padding: 10px 14px;
  border-radius: 8px;
  background: #faf5ff;
  border: 1px solid #e9d5ff;
  color: #581c87;
  font-size: 12px;
  line-height: 1.6;
  margin-bottom: 16px;
}
.dark .hint-box {
  background: #2e1065;
  border-color: #581c87;
  color: #e9d5ff;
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
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
  cursor: pointer;
}
.dark .check-card {
  background: #1e293b;
  border-color: #334155;
}
.check-card.checked {
  border-color: #7e22ce;
}
.check-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.check-title {
  font-weight: 600;
  font-size: 13px;
  flex: 1;
}
.status-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 5px;
}
.status-pill.ok {
  background: #dcfce7;
  color: #166534;
}
.status-pill.warn {
  background: #fef3c7;
  color: #b45309;
}
.status-pill.err {
  background: #fee2e2;
  color: #b91c1c;
}
.check-detail {
  font-size: 12px;
  color: #64748b;
  padding-left: 22px;
}
.dark .check-detail {
  color: #94a3b8;
}
.note-card {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px;
}
.dark .note-card {
  background: #1e293b;
  border-color: #334155;
}
.note-label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}
.note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
  background: #fff;
  color: #0f172a;
}
.dark .note-input {
  background: #0f172a;
  border-color: #334155;
  color: #f8fafc;
}
</style>

<template>
  <div class="log-app" :class="{ dark: ctx.theme === 'dark' }">
    <div class="tool-banner">
      <div class="banner-left">
        <span class="tech-tag vue">Vue 3 独立服务 · iframe 接入</span>
        <span class="runtime-tag">运行模式: {{ client.mode }}</span>
        <span class="ctx-pill">集群: <b>{{ ctx.cluster }}</b></span>
        <span class="ctx-pill">节点: <b>{{ ctx.node }}</b></span>
        <span class="ctx-pill">窗口: <b>{{ ctx.timeRange }}</b></span>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap">
        <button class="btn-secondary" @click="openReportModal">顶层导出报告弹窗</button>
        <button class="btn-secondary" @click="triggerNotify">发送全局诊断通知</button>
      </div>
    </div>

    <div class="toolbar">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="输入关键字过滤日志（切换其他工具再切回，此处输入状态会保活）..."
      />
      <div class="level-group">
        <button
          v-for="lv in ['ALL', 'ERROR', 'WARN', 'INFO']"
          :key="lv"
          class="level-btn"
          :class="{ active: levelFilter === lv }"
          @click="levelFilter = lv"
        >
          {{ lv }}
        </button>
      </div>
    </div>

    <div class="log-table-wrap">
      <table class="log-table">
        <thead>
          <tr>
            <th style="width: 155px">时间戳</th>
            <th style="width: 78px">级别</th>
            <th style="width: 130px">服务</th>
            <th>日志内容</th>
            <th style="width: 200px">链路追踪 (跨工具联动)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in filteredLogs" :key="item.id">
            <td class="mono muted">{{ item.time }}</td>
            <td>
              <span class="badge" :class="item.level.toLowerCase()">{{ item.level }}</span>
            </td>
            <td class="mono">{{ item.service }}</td>
            <td class="msg">{{ item.message }}</td>
            <td>
              <button class="trace-link" @click="jumpToTrace(item)">
                排查 Trace: {{ item.traceId }} →
              </button>
            </td>
          </tr>
          <tr v-if="filteredLogs.length === 0">
            <td colspan="5" class="empty">当前过滤条件下无匹配日志</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { createToolClient } from '@diag/sdk';

const client = createToolClient('tool-log');
const ctx = ref(client.getContext());
const keyword = ref('');
const levelFilter = ref('ALL');

const LOG_BANK = [
  {
    id: 1,
    time: '14:21:08.412',
    level: 'ERROR',
    service: 'order-gateway',
    traceId: 'tr-98f2a1',
    message: 'Upstream timeout after 3000ms calling inventory-rpc (connection pool exhausted)',
  },
  {
    id: 2,
    time: '14:21:11.094',
    level: 'WARN',
    service: 'auth-proxy',
    traceId: 'tr-44c01b',
    message: 'JWT JWKS cache refresh took 620ms on edge node',
  },
  {
    id: 3,
    time: '14:21:14.773',
    level: 'ERROR',
    service: 'payment-worker',
    traceId: 'tr-71e90d',
    message: 'Redis lock acquisition failed for key=pay:tx:882910 (CLUSTERDOWN)',
  },
  {
    id: 4,
    time: '14:21:19.205',
    level: 'INFO',
    service: 'metrics-agent',
    traceId: 'tr-10a33e',
    message: 'Scraped 4820 series in 42ms, wal_checkpoint=ok',
  },
  {
    id: 5,
    time: '14:21:25.881',
    level: 'WARN',
    service: 'ingress-envoy',
    traceId: 'tr-55d82c',
    message: 'Circuit breaker half-open on route /api/v2/checkout',
  },
];

const filteredLogs = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return LOG_BANK.map((log) => ({
    ...log,
    message: `[${ctx.value.node}] ${log.message}`,
  })).filter((log) => {
    const matchLevel = levelFilter.value === 'ALL' || log.level === levelFilter.value;
    const matchKw =
      !kw ||
      log.message.toLowerCase().includes(kw) ||
      log.service.toLowerCase().includes(kw) ||
      log.traceId.toLowerCase().includes(kw);
    return matchLevel && matchKw;
  });
});

function jumpToTrace(item) {
  client.navigateToTool('tool-metrics', {
    traceId: item.traceId,
    service: item.service,
    from: 'tool-log',
  });
}

function openReportModal() {
  client.openGlobalModal(
    `日志诊断导出报告 (${ctx.value.node})`,
    `该弹窗由 Vue 3 iframe 子工具请求应用中心基座在顶层弹出，避免被 iframe 区域裁切。\n\n统计摘要：\n- 集群: ${ctx.value.cluster}\n- 节点: ${ctx.value.node}\n- 过滤关键词: ${keyword.value || '(无)'}\n- 匹配日志数: ${filteredLogs.value.length} 条`
  );
}

function triggerNotify() {
  client.notify('success', `日志工具已对 ${ctx.value.node} 完成最近 ${ctx.value.timeRange} 异常扫描`);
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
.log-app {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 20px;
  min-height: 100%;
  box-sizing: border-box;
  background: #f8fafc;
  color: #0f172a;
}
.log-app.dark {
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
  margin-bottom: 16px;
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
.tech-tag.vue {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}
.dark .tech-tag.vue {
  background: #064e3b;
  color: #6ee7b7;
  border-color: #065f46;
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
.btn-secondary {
  padding: 7px 12px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #1e293b;
  cursor: pointer;
  font-size: 13px;
}
.dark .btn-secondary {
  background: #334155;
  border-color: #475569;
  color: #f8fafc;
}
.toolbar {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.search-input {
  flex: 1;
  min-width: 240px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
  background: #fff;
  color: #0f172a;
}
.dark .search-input {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}
.level-group {
  display: flex;
  gap: 6px;
}
.level-btn {
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.dark .level-btn {
  background: #1e293b;
  border-color: #334155;
  color: #cbd5e1;
}
.level-btn.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #fff;
}
.log-table-wrap {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
}
.dark .log-table-wrap {
  background: #1e293b;
  border-color: #334155;
}
.log-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.log-table th {
  text-align: left;
  padding: 11px 14px;
  background: #f1f5f9;
  color: #475569;
  font-weight: 600;
  border-bottom: 1px solid #e2e8f0;
}
.dark .log-table th {
  background: #0f172a;
  color: #94a3b8;
  border-bottom-color: #334155;
}
.log-table td {
  padding: 11px 14px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}
.dark .log-table td {
  border-bottom-color: #334155;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.muted {
  color: #64748b;
}
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 700;
}
.badge.error {
  background: #fee2e2;
  color: #b91c1c;
}
.badge.warn {
  background: #fef3c7;
  color: #b45309;
}
.badge.info {
  background: #dbeafe;
  color: #1d4ed8;
}
.trace-link {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-family: ui-monospace, monospace;
  cursor: pointer;
}
.trace-link:hover {
  background: #dbeafe;
}
.dark .trace-link {
  background: #1e3a8a;
  color: #93c5fd;
  border-color: #1d4ed8;
}
.empty {
  text-align: center;
  color: #94a3b8;
  padding: 32px !important;
}
</style>

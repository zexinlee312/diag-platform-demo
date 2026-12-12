<template>
  <div class="log-app" :class="{ dark: ctx.theme === 'dark' }">
    <div class="tool-banner">
      <div class="banner-left">
        <span class="tech-tag vue">Vue 3 子服务 · Wujie 微前端</span>
        <span class="runtime-tag">运行模式: {{ client.mode }}</span>
        <span class="ctx-pill">集群: <b>{{ ctx.cluster }}</b></span>
        <span class="ctx-pill">节点: <b>{{ ctx.node }}</b></span>
        <span class="ctx-pill">窗口: <b>{{ ctx.timeRange }}</b></span>
      </div>
      <button class="btn-secondary" @click="triggerNotify">发送全局诊断通知</button>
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
  --md-sys-color-primary: #0b57d0;
  --md-sys-color-on-primary: #ffffff;
  --md-sys-color-primary-container: #d3e3fd;
  --md-sys-color-on-primary-container: #041e49;
  --md-sys-color-background: #ffffff;
  --md-sys-color-surface: #f8f9fa;
  --md-sys-color-surface-container: #f3f5f6;
  --md-sys-color-on-surface: #1f1f1f;
  --md-sys-color-on-surface-variant: #444746;
  --md-sys-color-outline: #e0e2e0;
  --md-sys-color-outline-variant: #f1f3f4;

  font-family: 'Roboto', 'PingFang SC', 'Microsoft YaHei', Arial, sans-serif;
  padding: 24px;
  min-height: 100%;
  box-sizing: border-box;
  background: var(--md-sys-color-background);
  color: var(--md-sys-color-on-surface);
}
.log-app.dark {
  --md-sys-color-primary: #a8c7fa;
  --md-sys-color-on-primary: #062e6f;
  --md-sys-color-primary-container: #0842a0;
  --md-sys-color-on-primary-container: #d3e3fd;
  --md-sys-color-background: #1e1f20;
  --md-sys-color-surface: #131314;
  --md-sys-color-surface-container: #282a2c;
  --md-sys-color-on-surface: #e3e3e3;
  --md-sys-color-on-surface-variant: #c4c7c5;
  --md-sys-color-outline: #444746;
  --md-sys-color-outline-variant: #333537;
}
.tool-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 16px;
  border-radius: 12px;
  background: var(--md-sys-color-surface);
  border: 1px solid var(--md-sys-color-outline-variant);
  margin-bottom: 16px;
}
.banner-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tech-tag.vue {
  background: #e6f4ea;
  color: #0d652d;
  font-size: 12px;
  font-weight: 500;
  padding: 3px 10px;
  border-radius: 9999px;
}
.dark .tech-tag.vue {
  background: #0f5223;
  color: #c4eed0;
}
.runtime-tag {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
  padding: 3px 10px;
  background: var(--md-sys-color-surface-container);
  border-radius: 8px;
}
.ctx-pill {
  font-size: 12px;
  color: var(--md-sys-color-on-surface-variant);
}
.btn-secondary {
  padding: 7px 14px;
  border-radius: 9999px;
  border: 1px solid var(--md-sys-color-outline);
  background: var(--md-sys-color-background);
  color: var(--md-sys-color-on-surface);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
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
  padding: 9px 14px;
  border-radius: 8px;
  border: 1px solid var(--md-sys-color-outline);
  font-size: 13px;
  background: var(--md-sys-color-background);
  color: var(--md-sys-color-on-surface);
}
.level-group {
  display: flex;
  gap: 6px;
}
.level-btn {
  padding: 7px 14px;
  border-radius: 9999px;
  border: 1px solid var(--md-sys-color-outline);
  background: var(--md-sys-color-background);
  color: var(--md-sys-color-on-surface-variant);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.level-btn.active {
  background: var(--md-sys-color-primary-container);
  border-color: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
}
.log-table-wrap {
  background: var(--md-sys-color-background);
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 12px;
  overflow: hidden;
}
.log-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.log-table th {
  text-align: left;
  padding: 12px 14px;
  background: var(--md-sys-color-surface);
  color: var(--md-sys-color-on-surface-variant);
  font-weight: 500;
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
}
.log-table td {
  padding: 12px 14px;
  border-bottom: 1px solid var(--md-sys-color-outline-variant);
  vertical-align: middle;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.muted {
  color: var(--md-sys-color-on-surface-variant);
}
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}
.badge.error {
  background: #fce8e6;
  color: #8c1d18;
}
.badge.warn {
  background: #ffeedc;
  color: #5c3000;
}
.badge.info {
  background: #d3e3fd;
  color: #041e49;
}
.trace-link {
  background: var(--md-sys-color-primary-container);
  color: var(--md-sys-color-on-primary-container);
  border: none;
  padding: 5px 12px;
  border-radius: 9999px;
  font-size: 12px;
  font-family: ui-monospace, monospace;
  cursor: pointer;
}
.empty {
  text-align: center;
  color: var(--md-sys-color-on-surface-variant);
  padding: 32px !important;
}
</style>

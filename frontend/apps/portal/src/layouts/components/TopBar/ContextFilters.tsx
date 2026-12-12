import { defineComponent, onMounted, ref } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { fetchContextOptions, type ContextOptionsPayload } from '@/api/menu';
import { globalContext } from '@/stores/useAppStore';

const FALLBACK_OPTIONS: ContextOptionsPayload = {
  clusters: [
    { value: 'prod-cn-east-01', label: 'prod-cn-east-01' },
    { value: 'prod-us-west-02', label: 'prod-us-west-02' },
    { value: 'staging-canary', label: 'staging-canary' },
  ],
  nodes: [
    { value: 'node-k8s-worker-04', label: 'node-k8s-worker-04' },
    { value: 'node-k8s-worker-09', label: 'node-k8s-worker-09' },
    { value: 'node-redis-master-01', label: 'node-redis-master-01' },
  ],
  timeRanges: [
    { value: '15m', label: '最近 15 分钟' },
    { value: '1h', label: '最近 1 小时' },
    { value: '6h', label: '最近 6 小时' },
  ],
};

export default defineComponent({
  name: 'ContextFilters',
  setup() {
    const options = ref<ContextOptionsPayload>(FALLBACK_OPTIONS);

    onMounted(async () => {
      const remote = await fetchContextOptions();
      if (remote && remote.clusters.length > 0) {
        options.value = remote;
      }
    });

    return () => (
      <div class="pfdt-portal-context-bar">
        <div class="pfdt-portal-ctx-field">
          <span class="pfdt-portal-ctx-label">集群</span>
          <ElSelect
            v-model={globalContext.cluster}
            size="small"
            class="pfdt-portal-select"
            popper-class="pfdt-portal-select-popper"
            style={{ width: '150px' }}
          >
            {options.value.clusters.map((item) => (
              <ElOption key={item.value} value={item.value} label={item.label} />
            ))}
          </ElSelect>
        </div>

        <div class="pfdt-portal-ctx-field">
          <span class="pfdt-portal-ctx-label">节点</span>
          <ElSelect
            v-model={globalContext.node}
            size="small"
            class="pfdt-portal-select"
            popper-class="pfdt-portal-select-popper"
            style={{ width: '170px' }}
          >
            {options.value.nodes.map((item) => (
              <ElOption key={item.value} value={item.value} label={item.label} />
            ))}
          </ElSelect>
        </div>

        <div class="pfdt-portal-ctx-field">
          <span class="pfdt-portal-ctx-label">窗口</span>
          <ElSelect
            v-model={globalContext.timeRange}
            size="small"
            class="pfdt-portal-select"
            popper-class="pfdt-portal-select-popper"
            style={{ width: '112px' }}
          >
            {options.value.timeRanges.map((item) => (
              <ElOption key={item.value} value={item.value} label={item.label} />
            ))}
          </ElSelect>
        </div>
      </div>
    );
  },
});

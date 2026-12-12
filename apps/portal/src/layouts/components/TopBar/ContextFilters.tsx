import { defineComponent } from 'vue';
import { ElOption, ElSelect } from 'element-plus';
import { globalContext } from '@/stores/useAppStore';

export default defineComponent({
  name: 'ContextFilters',
  setup() {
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
            <ElOption value="prod-cn-east-01" label="prod-cn-east-01" />
            <ElOption value="prod-us-west-02" label="prod-us-west-02" />
            <ElOption value="staging-canary" label="staging-canary" />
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
            <ElOption value="node-k8s-worker-04" label="node-k8s-worker-04" />
            <ElOption value="node-k8s-worker-09" label="node-k8s-worker-09" />
            <ElOption value="node-redis-master-01" label="node-redis-master-01" />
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
            <ElOption value="15m" label="最近 15 分钟" />
            <ElOption value="1h" label="最近 1 小时" />
            <ElOption value="6h" label="最近 6 小时" />
          </ElSelect>
        </div>
      </div>
    );
  },
});

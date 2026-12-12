import { computed, defineComponent } from 'vue';
import { ElButton, ElDialog } from 'element-plus';
import { usePortalStore } from '@/stores/usePortalStore';
import './GlobalModal.scss';

export default defineComponent({
  name: 'GlobalModal',
  setup() {
    const { globalModal } = usePortalStore();

    const visible = computed({
      get: () => Boolean(globalModal.value),
      set: (val: boolean) => {
        if (!val) globalModal.value = null;
      },
    });

    return () => (
      <ElDialog
        v-model={visible.value}
        title={globalModal.value?.title || '全局信息'}
        width="540px"
        class="pfdt-portal-dialog"
        destroyOnClose
        v-slots={{
          footer: () => (
            <div class="pfdt-portal-dialog-footer">
              <span class="pfdt-portal-dialog-source">
                {globalModal.value ? `来源: ${globalModal.value.toolId}` : ''}
              </span>
              <ElButton
                type="primary"
                class="pfdt-portal-btn"
                onClick={() => {
                  visible.value = false;
                }}
              >
                关闭
              </ElButton>
            </div>
          ),
        }}
      >
        {globalModal.value && (
          <pre class="pfdt-portal-modal-pre">{globalModal.value.content}</pre>
        )}
      </ElDialog>
    );
  },
});

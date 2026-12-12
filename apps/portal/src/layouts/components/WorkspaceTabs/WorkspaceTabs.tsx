import { defineComponent, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import { Close } from '@element-plus/icons-vue';
import { getModeLabel } from '@/components/pure/ModeBadge/ModeBadge';
import type { MenuNode } from '@/models/menu';
import './WorkspaceTabs.scss';

export default defineComponent({
  name: 'WorkspaceTabs',
  props: {
    tabs: { type: Array as PropType<MenuNode[]>, default: () => [] },
    activeId: { type: String, required: true },
  },
  emits: {
    select: (_id: string) => true,
    close: (_id: string) => true,
  },
  setup(props, { emit }) {
    return () => (
      <div class="pfdt-portal-tab-strip" role="tablist" aria-label="已打开诊断工具页签">
        {props.tabs.map((tab) => {
          const isActive = props.activeId === tab.id;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              class={['pfdt-portal-tab-pill', { 'pfdt-portal-tab-pill--active': isActive }]}
              onClick={() => emit('select', tab.id)}
            >
              <span class="pfdt-portal-tab-pill-title">{tab.title}</span>
              <span class="pfdt-portal-tab-pill-mode">{getModeLabel(tab.runtime?.mode)}</span>
              {props.tabs.length > 1 && (
                <button
                  type="button"
                  class="pfdt-portal-tab-pill-close"
                  title="关闭并释放实例内存"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation();
                    emit('close', tab.id);
                  }}
                >
                  <ElIcon size={12}>
                    <Close />
                  </ElIcon>
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  },
});

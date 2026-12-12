import { defineComponent, type PropType } from 'vue';
import { ElButton, ElTag } from 'element-plus';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import { getMenuBadgeMeta } from '@/components/pure/ModeBadge/ModeBadge';
import type { MenuNode } from '@/models/menu';

function resolveTagType(item: MenuNode): 'primary' | 'success' | 'warning' | 'info' {
  const mode = item.runtime?.mode;
  if (mode === 'monorepo') return 'primary';
  if (mode === 'wujie') return 'success';
  if (mode === 'iframe') return 'warning';
  return 'info';
}

export default defineComponent({
  name: 'ToolRegistryCard',
  props: {
    item: { type: Object as PropType<MenuNode>, required: true },
  },
  emits: {
    trigger: (_item: MenuNode) => true,
  },
  setup(props, { emit }) {
    return () => {
      const badge = getMenuBadgeMeta(props.item);
      return (
        <div class="pfdt-portal-card">
          <div class="pfdt-portal-card-head">
            <div class="pfdt-portal-card-title-row">
              <MenuIcon name={props.item.icon} size={18} />
              <h3 class="pfdt-portal-card-title">{props.item.title}</h3>
            </div>
            <ElTag size="small" round type={resolveTagType(props.item)}>
              {badge.text}
            </ElTag>
          </div>
          <p class="pfdt-portal-card-desc">
            {props.item.subtitle || props.item.action?.type}
          </p>
          <div class="pfdt-portal-card-meta">
            <span>
              行为: <code>{props.item.action?.type || 'open_tab'}</code>
            </span>
            {props.item.runtime?.mode && (
              <span>
                {' '}
                · 模式: <code>{props.item.runtime.mode}</code>
              </span>
            )}
          </div>
          <div class="pfdt-portal-card-actions">
            <ElButton
              type="primary"
              plain
              size="small"
              class="pfdt-portal-btn"
              onClick={() => emit('trigger', props.item)}
            >
              触发交互 →
            </ElButton>
          </div>
        </div>
      );
    };
  },
});

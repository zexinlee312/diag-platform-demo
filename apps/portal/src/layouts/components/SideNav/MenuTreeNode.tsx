import { computed, defineComponent, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import { ArrowDown } from '@element-plus/icons-vue';
import { hasActiveDescendant } from '@/api/menu';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import ModeBadge from '@/components/pure/ModeBadge/ModeBadge';
import type { MenuNode } from '@/models/menu';

const MenuTreeNode = defineComponent({
  name: 'MenuTreeNode',
  props: {
    node: { type: Object as PropType<MenuNode>, required: true },
    depth: { type: Number, default: 0 },
    activeIds: { type: Array as PropType<string[]>, default: () => [] },
    expandedMap: { type: Object as PropType<Record<string, boolean>>, required: true },
    disabled: { type: Boolean, default: false },
  },
  emits: {
    toggle: (_groupId: string) => true,
    select: (_node: MenuNode) => true,
  },
  setup(props, { emit }) {
    const expanded = computed(() => {
      if (props.node.id in props.expandedMap) {
        return props.expandedMap[props.node.id];
      }
      return props.node.defaultExpanded !== false;
    });

    const isActive = computed(() => props.activeIds.includes(props.node.id));
    const groupActive = computed(() => hasActiveDescendant(props.node, props.activeIds));

    return () => {
      if (props.node.type === 'group') {
        return (
          <div
            class={[
              'pfdt-portal-group-card',
              {
                'pfdt-portal-group-card--expanded': expanded.value,
                'pfdt-portal-group-card--nested': props.depth > 0,
              },
            ]}
          >
            <button
              type="button"
              aria-expanded={expanded.value}
              tabindex={props.disabled ? -1 : 0}
              class={[
                'pfdt-portal-group-trigger',
                { 'pfdt-portal-group-trigger--active': groupActive.value },
              ]}
              onClick={() => emit('toggle', props.node.id)}
            >
              <span class="pfdt-portal-group-trigger-left">
                {props.node.icon && (
                  <MenuIcon
                    name={props.node.icon}
                    size={18}
                    class="pfdt-portal-nav-icon"
                  />
                )}
                <span class="pfdt-portal-nav-text">{props.node.title}</span>
              </span>
              <ElIcon
                size={16}
                class={[
                  'pfdt-portal-expand-chevron',
                  { 'pfdt-portal-expand-chevron--open': expanded.value },
                ]}
              >
                <ArrowDown />
              </ElIcon>
            </button>

            <div
              class={[
                'pfdt-portal-sub-nav-collapse',
                { 'pfdt-portal-sub-nav-collapse--open': expanded.value },
              ]}
              aria-hidden={props.disabled || !expanded.value}
            >
              <div class="pfdt-portal-sub-nav-inner">
                <div class="pfdt-portal-sub-nav-list">
                  {(props.node.children || []).map((child) => (
                    <MenuTreeNode
                      key={child.id}
                      node={child}
                      depth={props.depth + 1}
                      activeIds={props.activeIds}
                      expandedMap={props.expandedMap}
                      disabled={props.disabled || !expanded.value}
                      onToggle={(id) => emit('toggle', id)}
                      onSelect={(n) => emit('select', n)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      }

      return (
        <button
          type="button"
          aria-current={isActive.value ? 'page' : undefined}
          tabindex={props.disabled ? -1 : 0}
          class={[
            'pfdt-portal-nav-link',
            {
              'pfdt-portal-nav-link--active': isActive.value,
              'pfdt-portal-nav-link--sub': props.depth > 0,
            },
          ]}
          onClick={() => emit('select', props.node)}
        >
          <span class="pfdt-portal-nav-link-left">
            <MenuIcon
              name={props.node.icon || 'box'}
              size={props.depth > 0 ? 16 : 18}
              class="pfdt-portal-nav-icon"
            />
            <span class="pfdt-portal-nav-text">{props.node.title}</span>
          </span>
          <ModeBadge node={props.node} />
        </button>
      );
    };
  },
});

export default MenuTreeNode;

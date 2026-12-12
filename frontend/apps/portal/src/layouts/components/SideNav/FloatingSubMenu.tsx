import { defineComponent, type PropType } from 'vue';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import ModeBadge from '@/components/pure/ModeBadge/ModeBadge';
import type { MenuNode } from '@/models/menu';

export default defineComponent({
  name: 'FloatingSubMenu',
  props: {
    title: { type: String, required: true },
    items: { type: Array as PropType<MenuNode[]>, default: () => [] },
    open: { type: Boolean, default: false },
    activeIds: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: {
    select: (_node: MenuNode) => true,
  },
  setup(props, { emit }) {
    const renderMenuItem = (node: MenuNode) => (
      <button
        key={node.id}
        type="button"
        role="menuitem"
        tabindex={props.open ? 0 : -1}
        class={[
          'pfdt-portal-popover-link',
          { 'pfdt-portal-popover-link--active': props.activeIds.includes(node.id) },
        ]}
        onClick={() => emit('select', node)}
      >
        <span class="pfdt-portal-popover-link-left">
          <MenuIcon name={node.icon} size={15} />
          <span class="pfdt-portal-popover-link-text">{node.title}</span>
        </span>
        <ModeBadge node={node} />
      </button>
    );

    return () => (
      <div
        role="menu"
        aria-label={props.title}
        aria-hidden={!props.open}
        class={[
          'pfdt-portal-popover-bridge',
          { 'pfdt-portal-popover-bridge--open': props.open },
        ]}
      >
        <div class="pfdt-portal-popover-card">
          <div class="pfdt-portal-popover-header">{props.title}</div>
          {props.items.map((child) =>
            child.type === 'group' ? (
              <div key={child.id} class="pfdt-portal-popover-group">
                <div class="pfdt-portal-popover-sub-header">{child.title}</div>
                {(child.children || []).map(renderMenuItem)}
              </div>
            ) : (
              renderMenuItem(child)
            )
          )}
        </div>
      </div>
    );
  },
});

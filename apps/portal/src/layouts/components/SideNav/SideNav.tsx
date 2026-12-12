import { defineComponent, onMounted, onUnmounted, ref, type PropType } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { ArrowLeft, Setting } from '@element-plus/icons-vue';
import { hasActiveDescendant } from '@/api/menu';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import type { MenuNode } from '@/models/menu';
import { sidebarCollapsed, toggleSidebarCollapsed } from '@/stores/useAppStore';
import BrandHeader from './BrandHeader';
import FloatingSubMenu from './FloatingSubMenu';
import MenuTreeNode from './MenuTreeNode';
import './SideNav.scss';

export default defineComponent({
  name: 'SideNav',
  props: {
    menuTree: { type: Array as PropType<MenuNode[]>, default: () => [] },
    menuVersion: { type: String, default: '' },
    activeIds: { type: Array as PropType<string[]>, default: () => [] },
    expandedMap: { type: Object as PropType<Record<string, boolean>>, required: true },
  },
  emits: {
    toggleGroup: (_groupId: string) => true,
    selectMenu: (_node: MenuNode) => true,
    openConfig: () => true,
  },
  setup(props, { emit }) {
    const floatingGroupKey = ref<string | null>(null);
    const sidebarRef = ref<HTMLElement | null>(null);
    let closeTimer: number | null = null;

    const clearCloseTimer = () => {
      if (closeTimer !== null) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const handleOpenFloating = (key: string) => {
      clearCloseTimer();
      floatingGroupKey.value = key;
    };

    const handleScheduleCloseFloating = () => {
      clearCloseTimer();
      closeTimer = window.setTimeout(() => {
        floatingGroupKey.value = null;
      }, 120);
    };

    const toggleFloating = (key: string) => {
      floatingGroupKey.value = floatingGroupKey.value === key ? null : key;
    };

    const handleToggleSidebar = () => {
      clearCloseTimer();
      floatingGroupKey.value = null;
      toggleSidebarCollapsed();
    };

    const handleSelectFromFloating = (node: MenuNode) => {
      floatingGroupKey.value = null;
      emit('selectMenu', node);
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        floatingGroupKey.value &&
        sidebarRef.value &&
        !sidebarRef.value.contains(event.target as Node)
      ) {
        floatingGroupKey.value = null;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && floatingGroupKey.value) {
        floatingGroupKey.value = null;
      }
    };

    onMounted(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    });

    onUnmounted(() => {
      clearCloseTimer();
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    });

    return () => {
      const collapsed = sidebarCollapsed.value;

      return (
        <aside
          ref={sidebarRef}
          class={['pfdt-portal-sidebar', { 'pfdt-portal-sidebar--collapsed': collapsed }]}
        >
          <ElTooltip content={collapsed ? '展开导航栏' : '收起导航栏'} placement="right">
            <button
              type="button"
              aria-label={collapsed ? '展开导航栏' : '收起导航栏'}
              class="pfdt-portal-collapse-btn"
              onClick={handleToggleSidebar}
            >
              <ElIcon
                size={14}
                class={[
                  'pfdt-portal-collapse-icon',
                  { 'pfdt-portal-collapse-icon--flipped': collapsed },
                ]}
              >
                <ArrowLeft />
              </ElIcon>
            </button>
          </ElTooltip>

          <div class="pfdt-portal-sidebar-inner">
            <BrandHeader collapsed={collapsed} menuVersion={props.menuVersion} />

            <div class="pfdt-portal-nav-stage">
              {/* 展开态 Navigation Drawer */}
              <div
                class={[
                  'pfdt-portal-drawer-layer',
                  { 'pfdt-portal-drawer-layer--hidden': collapsed },
                ]}
                aria-hidden={collapsed}
              >
                <nav aria-label="主导航菜单" class="pfdt-portal-nav-list">
                  {props.menuTree.map((node) => (
                    <MenuTreeNode
                      key={node.id}
                      node={node}
                      depth={0}
                      activeIds={props.activeIds}
                      expandedMap={props.expandedMap}
                      disabled={collapsed}
                      onToggle={(id) => emit('toggleGroup', id)}
                      onSelect={(n) => emit('selectMenu', n)}
                    />
                  ))}
                </nav>

                <div class="pfdt-portal-drawer-footer">
                  <button
                    type="button"
                    class="pfdt-portal-config-btn"
                    tabindex={collapsed ? -1 : 0}
                    onClick={() => emit('openConfig')}
                  >
                    <ElIcon size={16}>
                      <Setting />
                    </ElIcon>
                    <span>菜单配置调试 (Mock)</span>
                  </button>
                </div>
              </div>

              {/* 收起态 M3 Navigation Rail */}
              <div
                class={[
                  'pfdt-portal-rail-layer',
                  { 'pfdt-portal-rail-layer--hidden': !collapsed },
                ]}
                aria-hidden={!collapsed}
              >
                <nav aria-label="主导航菜单" class="pfdt-portal-rail-list">
                  {props.menuTree.map((item) => {
                    const shortText = item.shortTitle || item.title.slice(0, 2);

                    if (item.type === 'group') {
                      const open = collapsed && floatingGroupKey.value === item.id;
                      const groupActive = hasActiveDescendant(item, props.activeIds);

                      return (
                        <div
                          key={item.id}
                          class="pfdt-portal-rail-group"
                          onMouseenter={() => handleOpenFloating(item.id)}
                          onMouseleave={handleScheduleCloseFloating}
                        >
                          <button
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={open}
                            tabindex={collapsed ? 0 : -1}
                            class={[
                              'pfdt-portal-rail-item',
                              { 'pfdt-portal-rail-item--active': groupActive },
                            ]}
                            onClick={() => toggleFloating(item.id)}
                          >
                            <div class="pfdt-portal-rail-indicator">
                              <MenuIcon name={item.icon} size={20} />
                            </div>
                            <span class="pfdt-portal-rail-label">{shortText}</span>
                          </button>

                          <FloatingSubMenu
                            title={item.title}
                            items={item.children || []}
                            open={open}
                            activeIds={props.activeIds}
                            onSelect={handleSelectFromFloating}
                          />
                        </div>
                      );
                    }

                    return (
                      <ElTooltip
                        key={item.id}
                        content={item.title}
                        placement="right"
                        showAfter={450}
                      >
                        <button
                          type="button"
                          tabindex={collapsed ? 0 : -1}
                          class={[
                            'pfdt-portal-rail-item',
                            { 'pfdt-portal-rail-item--active': props.activeIds.includes(item.id) },
                          ]}
                          onClick={() => emit('selectMenu', item)}
                        >
                          <div class="pfdt-portal-rail-indicator">
                            <MenuIcon name={item.icon} size={20} />
                          </div>
                          <span class="pfdt-portal-rail-label">{shortText}</span>
                        </button>
                      </ElTooltip>
                    );
                  })}

                  <ElTooltip content="菜单配置调试 (Mock)" placement="right" showAfter={300}>
                    <button
                      type="button"
                      tabindex={collapsed ? 0 : -1}
                      class="pfdt-portal-rail-item pfdt-portal-rail-item--config"
                      onClick={() => emit('openConfig')}
                    >
                      <div class="pfdt-portal-rail-indicator">
                        <ElIcon size={18}>
                          <Setting />
                        </ElIcon>
                      </div>
                      <span class="pfdt-portal-rail-label">配置</span>
                    </button>
                  </ElTooltip>
                </nav>
              </div>
            </div>
          </div>
        </aside>
      );
    };
  },
});

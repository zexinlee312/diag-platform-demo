import { computed, defineComponent, onMounted, onUnmounted, reactive, ref, type PropType } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { ArrowLeft, Coin, Setting } from '@element-plus/icons-vue';
import { hasActiveDescendant } from '@/api/menu';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import type { MenuNode } from '@/models/menu';
import { sidebarCollapsed, toggleSidebarCollapsed } from '@/stores/useAppStore';
import FloatingSubMenu from './FloatingSubMenu';
import MenuTreeNode from './MenuTreeNode';
import './SideNav.scss';

export default defineComponent({
  name: 'SideNav',
  props: {
    menuTree: { type: Array as PropType<MenuNode[]>, default: () => [] },
    activeIds: { type: Array as PropType<string[]>, default: () => [] },
    expandedMap: { type: Object as PropType<Record<string, boolean>>, required: true },
    configActive: { type: Boolean, default: false },
  },
  emits: {
    toggleGroup: (_groupId: string) => true,
    selectMenu: (_node: MenuNode) => true,
    openDataManagement: () => true,
    openConfig: () => true,
  },
  setup(props, { emit }) {
    const floatingGroupKey = ref<string | null>(null);
    const floatingCoords = reactive({ top: 72, left: 80 });
    const sidebarRef = ref<HTMLElement | null>(null);
    let closeTimer: number | null = null;

    const pinnedTopNode = computed(() => props.menuTree[0] || null);
    const middleNodes = computed(() => props.menuTree.slice(1));

    const clearCloseTimer = () => {
      if (closeTimer !== null) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
    };

    const updateFloatingPosition = (el: HTMLElement | null) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxTop = Math.max(72, window.innerHeight - 240);
      floatingCoords.top = Math.min(rect.top, maxTop);
      floatingCoords.left = rect.right;
    };

    const handleOpenFloating = (key: string, ev?: MouseEvent) => {
      clearCloseTimer();
      if (ev?.currentTarget instanceof HTMLElement) {
        updateFloatingPosition(ev.currentTarget);
      }
      floatingGroupKey.value = key;
    };

    const handleScheduleCloseFloating = () => {
      clearCloseTimer();
      closeTimer = window.setTimeout(() => {
        floatingGroupKey.value = null;
      }, 120);
    };

    const toggleFloating = (key: string, ev: MouseEvent) => {
      if (floatingGroupKey.value === key) {
        floatingGroupKey.value = null;
        return;
      }
      if (ev.currentTarget instanceof HTMLElement) {
        updateFloatingPosition(ev.currentTarget);
      }
      floatingGroupKey.value = key;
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
      const target = event.target as HTMLElement | null;
      if (!floatingGroupKey.value || !target) return;
      if (sidebarRef.value?.contains(target)) return;
      if (target.closest('.pfdt-portal-popover-bridge')) return;
      floatingGroupKey.value = null;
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

    const renderRailItem = (item: MenuNode, collapsed: boolean) => {
      const shortText = item.shortTitle || item.title.slice(0, 2);

      if (item.type === 'group') {
        const open = collapsed && floatingGroupKey.value === item.id;
        const groupActive = hasActiveDescendant(item, props.activeIds);

        return (
          <div
            key={item.id}
            class="pfdt-portal-rail-group"
            onMouseenter={(ev) => handleOpenFloating(item.id, ev)}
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
              onClick={(ev) => toggleFloating(item.id, ev)}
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
              top={floatingCoords.top}
              left={floatingCoords.left}
              activeIds={props.activeIds}
              onSelect={handleSelectFromFloating}
              onHoverEnter={clearCloseTimer}
              onHoverLeave={handleScheduleCloseFloating}
            />
          </div>
        );
      }

      return (
        <ElTooltip key={item.id} content={item.title} placement="right" showAfter={450}>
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
    };

    return () => {
      const collapsed = sidebarCollapsed.value;
      const isDataActive = props.activeIds.includes('data-management');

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
            <div class="pfdt-portal-nav-stage">
              {/* 展开态 Navigation Drawer：顶部固定第一项 + 中间滚动 + 底部固定两项 */}
              <div
                class={[
                  'pfdt-portal-drawer-layer',
                  { 'pfdt-portal-drawer-layer--hidden': collapsed },
                ]}
                aria-hidden={collapsed}
              >
                {pinnedTopNode.value && (
                  <>
                    <div class="pfdt-portal-drawer-top">
                      <MenuTreeNode
                        node={pinnedTopNode.value}
                        depth={0}
                        activeIds={props.activeIds}
                        expandedMap={props.expandedMap}
                        disabled={collapsed}
                        onToggle={(id) => emit('toggleGroup', id)}
                        onSelect={(n) => emit('selectMenu', n)}
                      />
                    </div>
                    <div class="pfdt-portal-drawer-divider" aria-hidden="true" />
                  </>
                )}

                <nav aria-label="主导航菜单" class="pfdt-portal-nav-list">
                  {middleNodes.value.map((node) => (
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
                    aria-current={isDataActive ? 'page' : undefined}
                    tabindex={collapsed ? -1 : 0}
                    class={[
                      'pfdt-portal-nav-link',
                      { 'pfdt-portal-nav-link--active': isDataActive },
                    ]}
                    onClick={() => emit('openDataManagement')}
                  >
                    <span class="pfdt-portal-nav-link-left">
                      <ElIcon size={18} class="pfdt-portal-nav-icon">
                        <Coin />
                      </ElIcon>
                      <span class="pfdt-portal-nav-text">数据管理</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    tabindex={collapsed ? -1 : 0}
                    class={[
                      'pfdt-portal-nav-link',
                      { 'pfdt-portal-nav-link--active': props.configActive },
                    ]}
                    onClick={() => emit('openConfig')}
                  >
                    <span class="pfdt-portal-nav-link-left">
                      <ElIcon size={18} class="pfdt-portal-nav-icon">
                        <Setting />
                      </ElIcon>
                      <span class="pfdt-portal-nav-text">菜单配置管理</span>
                    </span>
                  </button>
                </div>
              </div>

              {/* 收起态 M3 Navigation Rail：顶部固定第一项 + 60%居中分割线 + 中间滚动 + 60%居中分割线 + 底部固定两项 */}
              <div
                class={[
                  'pfdt-portal-rail-layer',
                  { 'pfdt-portal-rail-layer--hidden': !collapsed },
                ]}
                aria-hidden={!collapsed}
              >
                {pinnedTopNode.value && (
                  <>
                    <div class="pfdt-portal-rail-top">
                      {renderRailItem(pinnedTopNode.value, collapsed)}
                    </div>
                    <div class="pfdt-portal-rail-divider" aria-hidden="true" />
                  </>
                )}

                <nav aria-label="主导航菜单" class="pfdt-portal-rail-middle">
                  <div class="pfdt-portal-rail-list">
                    {middleNodes.value.map((item) => renderRailItem(item, collapsed))}
                  </div>
                </nav>

                <div class="pfdt-portal-rail-footer">
                  <div class="pfdt-portal-rail-divider" aria-hidden="true" />

                  <ElTooltip content="数据管理" placement="right" showAfter={300}>
                    <button
                      type="button"
                      tabindex={collapsed ? 0 : -1}
                      class={[
                        'pfdt-portal-rail-item',
                        { 'pfdt-portal-rail-item--active': isDataActive },
                      ]}
                      onClick={() => emit('openDataManagement')}
                    >
                      <div class="pfdt-portal-rail-indicator">
                        <ElIcon size={18}>
                          <Coin />
                        </ElIcon>
                      </div>
                      <span class="pfdt-portal-rail-label">数据</span>
                    </button>
                  </ElTooltip>

                  <ElTooltip content="菜单配置管理" placement="right" showAfter={300}>
                    <button
                      type="button"
                      tabindex={collapsed ? 0 : -1}
                      class={[
                        'pfdt-portal-rail-item',
                        { 'pfdt-portal-rail-item--active': props.configActive },
                      ]}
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
                </div>
              </div>
            </div>
          </div>
        </aside>
      );
    };
  },
});

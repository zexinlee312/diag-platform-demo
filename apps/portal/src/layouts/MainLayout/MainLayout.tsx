import { defineComponent } from 'vue';
import PageBreadcrumb from '@/layouts/components/PageBreadcrumb/PageBreadcrumb';
import SideNav from '@/layouts/components/SideNav/SideNav';
import TopBar from '@/layouts/components/TopBar/TopBar';
import WorkspaceTabs from '@/layouts/components/WorkspaceTabs/WorkspaceTabs';
import ToolViewport from '@/pages/workspace/ToolViewport';
import {
  MAX_ALIVE_TABS,
  closeTab,
  dispatchMenuAction,
  handleResetMenus,
  reloadMenus,
  toggleGroupExpand,
  usePortalStore,
} from '@/stores/usePortalStore';
import './MainLayout.scss';

export default defineComponent({
  name: 'MainLayout',
  setup() {
    const {
      menuTree,
      menuVersion,
      activeMenuIds,
      expandedMap,
      openTabs,
      activeToolId,
      showMenuConfigModal,
    } = usePortalStore();

    return () => (
      <div class="pfdt-portal-layout-root">
        <SideNav
          menuTree={menuTree.value}
          menuVersion={menuVersion.value}
          activeIds={activeMenuIds.value}
          expandedMap={expandedMap}
          onToggleGroup={toggleGroupExpand}
          onSelectMenu={(node) => void dispatchMenuAction(node)}
          onOpenConfig={() => {
            showMenuConfigModal.value = true;
          }}
        />

        <div class="pfdt-portal-workspace-column">
          <TopBar
            aliveCount={openTabs.value.length}
            maxAlive={MAX_ALIVE_TABS}
            onReloadMenus={() => void reloadMenus()}
            onOpenConfig={() => {
              showMenuConfigModal.value = true;
            }}
            onResetMenus={handleResetMenus}
          />

          <main class="pfdt-portal-main-canvas">
            <div class="pfdt-portal-canvas-header">
              <PageBreadcrumb menuTree={menuTree.value} activeId={activeToolId.value} />

              <WorkspaceTabs
                tabs={openTabs.value}
                activeId={activeToolId.value}
                onSelect={(id) => {
                  activeToolId.value = id;
                }}
                onClose={closeTab}
              />
            </div>

            <div class="pfdt-portal-workspace-panel">
              <ToolViewport />
            </div>
          </main>
        </div>
      </div>
    );
  },
});

import { defineComponent, h, KeepAlive } from 'vue';
import { MONOREPO_COMPONENT_MAP } from '@/config/monorepoRegistry';
import DataManagementPage from '@/pages/data/DataManagementPage';
import OverviewPage from '@/pages/overview/OverviewPage';
import {
  dispatchMenuAction,
  reloadMenus,
  resolveIframeUrl,
  setIframeRef,
  syncContextToIframe,
  usePortalStore,
} from '@/stores/usePortalStore';
import './ToolViewport.scss';

export default defineComponent({
  name: 'ToolViewport',
  setup() {
    const {
      openTabs,
      activeToolId,
      activeTab,
      aliveMonorepoNames,
      flatMenuItems,
      showMenuConfigModal,
    } = usePortalStore();

    return () => {
      const currentTab = activeTab.value;
      const monorepoKey = currentTab?.runtime?.componentKey || '';
      const MonorepoComp = MONOREPO_COMPONENT_MAP[monorepoKey];

      return (
        <>
          {openTabs.value.map((tab) => {
            const isVisible = activeToolId.value === tab.id;
            const mode = tab.runtime?.mode;

            if (mode === 'builtin') {
              return (
                <div
                  key={tab.id}
                  v-show={isVisible}
                  style={
                    tab.runtime?.componentKey === 'data-management' ? { height: '100%' } : undefined
                  }
                >
                  {tab.runtime?.componentKey === 'data-management' ? (
                    <DataManagementPage />
                  ) : (
                    <OverviewPage
                      items={flatMenuItems.value}
                      onOpenConfig={() => {
                        showMenuConfigModal.value = true;
                      }}
                      onReloadMenus={() => void reloadMenus()}
                      onTriggerItem={(item) => void dispatchMenuAction(item)}
                    />
                  )}
                </div>
              );
            }

            if (mode === 'iframe') {
              return (
                <div key={tab.id} v-show={isVisible} class="pfdt-portal-iframe-container">
                  <iframe
                    ref={(el) => setIframeRef(tab.id, tab.id, el)}
                    src={resolveIframeUrl(tab.runtime?.entry, tab.id)}
                    sandbox={tab.runtime?.sandbox || undefined}
                    class="pfdt-portal-tool-iframe"
                    title={tab.title}
                    onLoad={() => syncContextToIframe(tab.id)}
                  />
                </div>
              );
            }

            return null;
          })}

          <KeepAlive include={aliveMonorepoNames.value}>
            {currentTab?.runtime?.mode === 'monorepo' ? (
              MonorepoComp ? (
                h(MonorepoComp, { key: currentTab.id })
              ) : (
                <div key={`fallback-${currentTab.id}`} class="pfdt-portal-fallback-card">
                  <h3>未找到对应的 Monorepo 子包组件</h3>
                  <p>
                    后端菜单下发的 <code>componentKey: "{monorepoKey}"</code>{' '}
                    未在基座注册，可将配置模式切换为 <code>iframe</code> 兜底。
                  </p>
                </div>
              )
            ) : null}
          </KeepAlive>
        </>
      );
    };
  },
});

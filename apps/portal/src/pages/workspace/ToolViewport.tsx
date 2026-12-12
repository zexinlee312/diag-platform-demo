import { defineComponent, h, KeepAlive } from 'vue';
import WujieVue from 'wujie-vue3';
import { MONOREPO_COMPONENT_MAP } from '@/config/monorepoRegistry';
import OverviewPage from '@/pages/overview/OverviewPage';
import { globalContext } from '@/stores/useAppStore';
import {
  dispatchMenuAction,
  reloadMenus,
  resolveEntryUrl,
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
      navParamsMap,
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
                <div key={tab.id} v-show={isVisible}>
                  <OverviewPage
                    items={flatMenuItems.value}
                    onOpenConfig={() => {
                      showMenuConfigModal.value = true;
                    }}
                    onReloadMenus={() => void reloadMenus()}
                    onTriggerItem={(item) => void dispatchMenuAction(item)}
                  />
                </div>
              );
            }

            if (mode === 'wujie') {
              return (
                <div key={tab.id} v-show={isVisible} class="pfdt-portal-micro-container">
                  <WujieVue
                    width="100%"
                    height="100%"
                    name={tab.id}
                    url={resolveEntryUrl(tab.runtime?.entry)}
                    sync={Boolean(tab.runtime?.syncRoute)}
                    alive={tab.action?.keepAlive !== false}
                    props={{ context: globalContext, navParams: navParamsMap[tab.id] || {} }}
                  />
                </div>
              );
            }

            if (mode === 'iframe') {
              return (
                <div key={tab.id} v-show={isVisible} class="pfdt-portal-iframe-container">
                  <iframe
                    ref={(el) => setIframeRef(tab.id, el)}
                    src={resolveIframeUrl(tab.runtime?.entry, tab.id)}
                    sandbox={tab.runtime?.sandbox || undefined}
                    class="pfdt-portal-tool-iframe"
                    title="iframe diagnostic tool"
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

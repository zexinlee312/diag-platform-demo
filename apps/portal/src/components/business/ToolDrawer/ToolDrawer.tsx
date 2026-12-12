import { defineComponent, h } from 'vue';
import { ElDrawer } from 'element-plus';
import WujieVue from 'wujie-vue3';
import MenuIcon from '@/components/pure/MenuIcon/MenuIcon';
import ModeBadge from '@/components/pure/ModeBadge/ModeBadge';
import { MONOREPO_COMPONENT_MAP } from '@/config/monorepoRegistry';
import { globalContext } from '@/stores/useAppStore';
import {
  onDrawerClosed,
  resolveEntryUrl,
  resolveIframeUrl,
  setIframeRef,
  syncContextToIframe,
  usePortalStore,
} from '@/stores/usePortalStore';
import './ToolDrawer.scss';

export default defineComponent({
  name: 'ToolDrawer',
  setup() {
    const { drawerVisible, drawerTool, navParamsMap } = usePortalStore();

    return () => {
      const tool = drawerTool.value;
      const monorepoComp = tool?.runtime?.componentKey
        ? MONOREPO_COMPONENT_MAP[tool.runtime.componentKey]
        : null;

      return (
        <ElDrawer
          v-model={drawerVisible.value}
          size={tool?.action?.drawerWidth || '640px'}
          class="pfdt-portal-drawer"
          destroyOnClose
          onClosed={onDrawerClosed}
          v-slots={{
            header: () =>
              tool ? (
                <div class="pfdt-portal-drawer-head">
                  <MenuIcon name={tool.icon} size={18} />
                  <span class="pfdt-portal-drawer-title">{tool.title}</span>
                  <ModeBadge node={tool} />
                </div>
              ) : null,
          }}
        >
          {tool && (
            <div class="pfdt-portal-drawer-content">
              {tool.runtime?.mode === 'wujie' ? (
                <WujieVue
                  width="100%"
                  height="100%"
                  name={`drawer-${tool.id}`}
                  url={resolveEntryUrl(tool.runtime.entry)}
                  sync={false}
                  alive={false}
                  props={{ context: globalContext, navParams: navParamsMap[tool.id] || {} }}
                />
              ) : tool.runtime?.mode === 'iframe' ? (
                <iframe
                  ref={(el) => setIframeRef('__drawer__', el)}
                  src={resolveIframeUrl(tool.runtime.entry, tool.id)}
                  sandbox={tool.runtime.sandbox || undefined}
                  class="pfdt-portal-tool-iframe"
                  title="drawer iframe tool"
                  onLoad={() => syncContextToIframe('__drawer__')}
                />
              ) : tool.runtime?.mode === 'monorepo' && monorepoComp ? (
                h(monorepoComp)
              ) : (
                <div class="pfdt-portal-fallback-card">
                  <h3>暂不支持的抽屉运行时: {tool.runtime?.mode}</h3>
                </div>
              )}
            </div>
          )}
        </ElDrawer>
      );
    };
  },
});

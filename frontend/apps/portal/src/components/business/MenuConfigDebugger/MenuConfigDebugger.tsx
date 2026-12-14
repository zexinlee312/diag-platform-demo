import { defineComponent, ref, watch } from 'vue';
import { ElButton, ElDialog, ElInput } from 'element-plus';
import { resetPortalMenus } from '@/api/menu';
import type { MenuNode } from '@/models/menu';
import { applyCustomMenus, usePortalStore } from '@/stores/usePortalStore';
import './MenuConfigDebugger.scss';

export default defineComponent({
  name: 'MenuConfigDebugger',
  setup() {
    const { menuTree, showMenuConfigModal } = usePortalStore();
    const jsonDraft = ref('');
    const jsonError = ref('');

    watch(
      () => showMenuConfigModal.value,
      (open) => {
        if (open) {
          jsonDraft.value = JSON.stringify(menuTree.value, null, 2);
          jsonError.value = '';
        }
      }
    );

    const mutateDraftTree = (mutator: (nodes: MenuNode[]) => void) => {
      try {
        const parsed = JSON.parse(jsonDraft.value) as MenuNode[];
        mutator(parsed);
        jsonDraft.value = JSON.stringify(parsed, null, 2);
        jsonError.value = '';
      } catch (err) {
        jsonError.value = err instanceof Error ? err.message : String(err);
      }
    };

    const presetTerminalAsDrawer = () => {
      mutateDraftTree((list) => {
        const walk = (nodes: MenuNode[]) => {
          for (const n of nodes) {
            if (n.id === 'tool-terminal') {
              n.action = { type: 'open_drawer', drawerWidth: '640px' };
              n.subtitle = '已动态切为右侧抽屉打开';
              n.badge = { text: '抽屉', tone: 'warn' };
            }
            if (n.children) walk(n.children);
          }
        };
        walk(list);
      });
    };

    const presetInspectorToDrawer = () => {
      mutateDraftTree((list) => {
        const walk = (nodes: MenuNode[]) => {
          for (const n of nodes) {
            if (n.id === 'tool-inspector') {
              n.action = { type: 'open_drawer', drawerWidth: '720px' };
              n.subtitle = '已动态改为右侧抽屉模式';
              n.badge = { text: '抽屉', tone: 'warn' };
            }
            if (n.children) walk(n.children);
          }
        };
        walk(list);
      });
    };

    const presetAppendRemoteIconItem = () => {
      mutateDraftTree((list) => {
        list.push({
          id: `custom-ext-${Date.now().toString().slice(-4)}`,
          type: 'item',
          title: '远程图标自定义终端',
          shortTitle: '自定义',
          subtitle: '动态新增 · 远程 SVG',
          icon: 'https://api.iconify.design/lucide/cpu.svg',
          order: 99,
          visible: true,
          action: { type: 'open_tab', keepAlive: true },
          runtime: { mode: 'iframe', entry: '/embed/tool-terminal/?node={{node}}' },
        });
      });
    };

    const presetResetDefault = async () => {
      const payload = await resetPortalMenus();
      jsonDraft.value = JSON.stringify(payload.menus, null, 2);
      jsonError.value = '';
    };

    const handleApply = async () => {
      try {
        const parsed = JSON.parse(jsonDraft.value) as MenuNode[];
        if (!Array.isArray(parsed)) {
          jsonError.value = '根节点必须是菜单数组 []';
          return;
        }
        await applyCustomMenus(parsed);
      } catch (err) {
        jsonError.value = `JSON 格式错误: ${err instanceof Error ? err.message : String(err)}`;
      }
    };

    return () => (
      <ElDialog
        v-model={showMenuConfigModal.value}
        title="后台菜单配置管理 (PortalService · PostgreSQL 持久化)"
        width="760px"
        class="pfdt-portal-dialog"
        v-slots={{
          footer: () => (
            <div class="pfdt-portal-dialog-footer">
              <span class="pfdt-portal-dialog-source">
                应用后左侧菜单树与面包屑将无刷新热更新
              </span>
              <div class="pfdt-portal-debugger-actions">
                <ElButton
                  class="pfdt-portal-btn"
                  onClick={() => {
                    showMenuConfigModal.value = false;
                  }}
                >
                  取消
                </ElButton>
                <ElButton type="primary" class="pfdt-portal-btn" onClick={handleApply}>
                  应用并热更新菜单
                </ElButton>
              </div>
            </div>
          ),
        }}
      >
        <div class="pfdt-portal-preset-row">
          <ElButton size="small" class="pfdt-portal-btn" onClick={presetTerminalAsDrawer}>
            预设1: 把「JSON 分布分析台 B」切为抽屉模式
          </ElButton>
          <ElButton size="small" class="pfdt-portal-btn" onClick={presetInspectorToDrawer}>
            预设2: 把「JSON 时序分析台 A」切为抽屉模式
          </ElButton>
          <ElButton size="small" class="pfdt-portal-btn" onClick={presetAppendRemoteIconItem}>
            预设3: 新增远程图标工具
          </ElButton>
          <ElButton size="small" class="pfdt-portal-btn" onClick={presetResetDefault}>
            恢复默认菜单
          </ElButton>
        </div>

        <ElInput
          v-model={jsonDraft.value}
          type="textarea"
          rows={14}
          class="pfdt-portal-json-textarea"
          {...({ spellcheck: false } as Record<string, unknown>)}
        />
        {jsonError.value && <div class="pfdt-portal-json-error">{jsonError.value}</div>}
      </ElDialog>
    );
  },
});

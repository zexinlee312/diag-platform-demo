import { defineComponent, type PropType } from 'vue';
import { ElButton } from 'element-plus';
import type { MenuNode } from '@/models/menu';
import GuidePanel from './components/GuidePanel';
import ToolRegistryCard from './components/ToolRegistryCard';
import './OverviewPage.scss';

export default defineComponent({
  name: 'OverviewPage',
  props: {
    items: { type: Array as PropType<MenuNode[]>, default: () => [] },
  },
  emits: {
    openConfig: () => true,
    reloadMenus: () => true,
    triggerItem: (_item: MenuNode) => true,
  },
  setup(props, { emit }) {
    return () => (
      <section class="pfdt-portal-overview">
        <div class="pfdt-portal-hero-surface">
          <div class="pfdt-portal-hero-copy">
            <span class="pfdt-portal-hero-eyebrow">
              Material Design 3 · Element Plus · Vue 3 TSX
            </span>
            <h2 class="pfdt-portal-hero-title">统一诊断应用中心</h2>
            <p class="pfdt-portal-hero-desc">
              基于参考工程的 <b>Navigation Drawer / Rail 双态侧栏 + Tonal Surface</b>{' '}
              规范打造，菜单树完全由后端元数据驱动，通过 <code>@diag/sdk (TypeScript v2)</code>{' '}
              统一调度 <code>Monorepo</code> 与多个独立 <code>iframe</code> 工具，支持跨 iframe 双向 RPC 与 Pub/Sub 广播联动。
            </p>
          </div>
          <div class="pfdt-portal-hero-actions">
            <ElButton
              type="primary"
              class="pfdt-portal-btn"
              onClick={() => emit('openConfig')}
            >
              打开菜单配置调试器
            </ElButton>
            <ElButton class="pfdt-portal-btn" onClick={() => emit('reloadMenus')}>
              刷新后端菜单
            </ElButton>
          </div>
        </div>

        <div class="pfdt-portal-arch-grid">
          {props.items
            .filter((item) => item.id !== 'overview')
            .map((item) => (
              <ToolRegistryCard
                key={item.id}
                item={item}
                onTrigger={(target) => emit('triggerItem', target)}
              />
            ))}
        </div>

        <GuidePanel />
      </section>
    );
  },
});

import { computed, defineComponent } from 'vue';
import {
  ElBadge,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElTooltip,
} from 'element-plus';
import { Bell, Refresh, Setting, User } from '@element-plus/icons-vue';
import { globalContext, toggleThemeMode } from '@/stores/useAppStore';
import BrandHeader from './BrandHeader';
import ContextFilters from './ContextFilters';
import ThemeSwitch from './ThemeSwitch';
import './TopBar.scss';

export default defineComponent({
  name: 'TopBar',
  props: {
    menuVersion: { type: String, default: '' },
    aliveCount: { type: Number, default: 1 },
    maxAlive: { type: Number, default: 5 },
  },
  emits: {
    reloadMenus: () => true,
    openConfig: () => true,
    resetMenus: () => true,
  },
  setup(props, { emit }) {
    const isDark = computed(() => globalContext.theme === 'dark');

    const handleUserCommand = (cmd: string) => {
      if (cmd === 'reset') emit('resetMenus');
      if (cmd === 'theme') toggleThemeMode();
    };

    return () => (
      <header class="pfdt-portal-topbar">
        <div class="pfdt-portal-topbar-left">
          <BrandHeader menuVersion={props.menuVersion} />
          <span class="pfdt-portal-topbar-divider" aria-hidden="true" />
          <ContextFilters />
        </div>

        <div class="pfdt-portal-topbar-actions">
          <ElTooltip content="重新拉取数据驱动菜单">
            <button
              type="button"
              aria-label="刷新菜单"
              class="pfdt-portal-icon-btn"
              onClick={() => emit('reloadMenus')}
            >
              <ElIcon size={18}>
                <Refresh />
              </ElIcon>
            </button>
          </ElTooltip>

          <ElTooltip content="后台菜单配置管理 (PortalService)">
            <button
              type="button"
              aria-label="菜单配置调试器"
              class="pfdt-portal-icon-btn"
              onClick={() => emit('openConfig')}
            >
              <ElIcon size={18}>
                <Setting />
              </ElIcon>
            </button>
          </ElTooltip>

          <ElTooltip content={`当前保活页签 ${props.aliveCount}/${props.maxAlive} 个`}>
            <button type="button" aria-label="保活状态" class="pfdt-portal-icon-btn">
              <ElBadge value={props.aliveCount} max={9} type="primary">
                <ElIcon size={18}>
                  <Bell />
                </ElIcon>
              </ElBadge>
            </button>
          </ElTooltip>

          <ThemeSwitch />

          <ElDropdown
            trigger="click"
            placement="bottom-end"
            popper-class="pfdt-portal-dropdown-popper"
            onCommand={handleUserCommand}
            v-slots={{
              dropdown: () => (
                <ElDropdownMenu>
                  <ElDropdownItem disabled>{globalContext.operator}</ElDropdownItem>
                  <ElDropdownItem divided command="reset">
                    恢复默认菜单配置
                  </ElDropdownItem>
                  <ElDropdownItem command="theme">
                    切换为{isDark.value ? '浅色' : '深色'}模式
                  </ElDropdownItem>
                </ElDropdownMenu>
              ),
            }}
          >
            <button type="button" aria-label="用户菜单" class="pfdt-portal-avatar-btn">
              <ElIcon size={18}>
                <User />
              </ElIcon>
            </button>
          </ElDropdown>
        </div>
      </header>
    );
  },
});

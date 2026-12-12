import { computed, defineComponent } from 'vue';
import { ElIcon, ElTooltip } from 'element-plus';
import { Moon, Sunny } from '@element-plus/icons-vue';
import { globalContext, toggleThemeMode } from '@/stores/useAppStore';

export default defineComponent({
  name: 'ThemeSwitch',
  setup() {
    const isDark = computed(() => globalContext.theme === 'dark');

    return () => (
      <ElTooltip content={isDark.value ? '切换为浅色主题' : '切换为深色主题'}>
        <button
          type="button"
          role="switch"
          aria-checked={isDark.value}
          aria-label="切换明暗主题"
          class="pfdt-portal-theme-switch"
          onClick={toggleThemeMode}
        >
          <span
            class={[
              'pfdt-portal-theme-thumb',
              { 'pfdt-portal-theme-thumb--dark': isDark.value },
            ]}
          >
            <ElIcon size={11}>{isDark.value ? <Sunny /> : <Moon />}</ElIcon>
          </span>
        </button>
      </ElTooltip>
    );
  },
});

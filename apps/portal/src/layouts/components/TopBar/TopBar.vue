<template>
  <header class="top-bar">
    <!-- 左侧：全局诊断上下文筛选（与子应用 SDK 联动） -->
    <div class="context-bar">
      <div class="ctx-field">
        <span class="ctx-label">集群</span>
        <el-select v-model="globalContext.cluster" size="small" style="width: 150px">
          <el-option value="prod-cn-east-01" label="prod-cn-east-01" />
          <el-option value="prod-us-west-02" label="prod-us-west-02" />
          <el-option value="staging-canary" label="staging-canary" />
        </el-select>
      </div>
      <div class="ctx-field">
        <span class="ctx-label">节点</span>
        <el-select v-model="globalContext.node" size="small" style="width: 170px">
          <el-option value="node-k8s-worker-04" label="node-k8s-worker-04" />
          <el-option value="node-k8s-worker-09" label="node-k8s-worker-09" />
          <el-option value="node-redis-master-01" label="node-redis-master-01" />
        </el-select>
      </div>
      <div class="ctx-field">
        <span class="ctx-label">窗口</span>
        <el-select v-model="globalContext.timeRange" size="small" style="width: 112px">
          <el-option value="15m" label="最近 15 分钟" />
          <el-option value="1h" label="最近 1 小时" />
          <el-option value="6h" label="最近 6 小时" />
        </el-select>
      </div>
    </div>

    <!-- 右侧：参照参考工程 TopBar 操作组 + M3 明暗开关 + 用户菜单 -->
    <div class="actions">
      <el-tooltip content="重新拉取数据驱动菜单">
        <button type="button" aria-label="刷新菜单" class="icon-button" @click="$emit('reload-menus')">
          <el-icon :size="18"><Refresh /></el-icon>
        </button>
      </el-tooltip>

      <el-tooltip content="菜单配置调试器 (Mock JSON)">
        <button
          type="button"
          aria-label="菜单配置调试器"
          class="icon-button"
          @click="$emit('open-config')"
        >
          <el-icon :size="18"><Setting /></el-icon>
        </button>
      </el-tooltip>

      <el-tooltip :content="`当前保活页签 ${aliveCount}/${maxAlive} 个`">
        <button type="button" aria-label="保活状态" class="icon-button">
          <el-badge :value="aliveCount" :max="9" type="primary">
            <el-icon :size="18"><Bell /></el-icon>
          </el-badge>
        </button>
      </el-tooltip>

      <!-- M3 胶囊明暗主题切换开关 -->
      <el-tooltip :content="isDark ? '切换为浅色主题' : '切换为深色主题'">
        <button
          type="button"
          role="switch"
          :aria-checked="isDark"
          aria-label="切换明暗主题"
          class="theme-switch"
          @click="toggleThemeMode"
        >
          <span class="theme-thumb" :class="{ 'theme-thumb-dark': isDark }">
            <el-icon :size="11">
              <Sunny v-if="isDark" />
              <Moon v-else />
            </el-icon>
          </span>
        </button>
      </el-tooltip>

      <!-- 用户头像下拉菜单 -->
      <el-dropdown trigger="click" placement="bottom-end" @command="handleUserCommand">
        <button type="button" aria-label="用户菜单" class="avatar-button">
          <el-icon :size="18"><User /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item disabled>{{ globalContext.operator }}</el-dropdown-item>
            <el-dropdown-item divided command="reset">恢复默认菜单配置</el-dropdown-item>
            <el-dropdown-item command="theme">
              切换为{{ isDark ? '浅色' : '深色' }}模式
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue';
import { Bell, Moon, Refresh, Setting, Sunny, User } from '@element-plus/icons-vue';
import { globalContext, toggleThemeMode } from '@/composables/useAppState';

defineProps({
  aliveCount: { type: Number, default: 1 },
  maxAlive: { type: Number, default: 5 },
});

const emit = defineEmits(['reload-menus', 'open-config', 'reset-menus']);

const isDark = computed(() => globalContext.theme === 'dark');

function handleUserCommand(cmd) {
  if (cmd === 'reset') emit('reset-menus');
  if (cmd === 'theme') toggleThemeMode();
}
</script>

<style scoped lang="scss">
.top-bar {
  height: $topbar-height;
  flex-shrink: 0;
  background-color: $color-background;
  border-bottom: 1px solid $color-outline-variant;
  padding: $spacing-sm $spacing-2xl;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-lg;
}

.context-bar {
  display: flex;
  align-items: center;
  gap: $spacing-md;
  flex-wrap: wrap;
}

.ctx-field {
  display: inline-flex;
  align-items: center;
  gap: $spacing-xs;
}

.ctx-label {
  @include text-label-md;
  color: $color-on-surface-variant;
}

.actions {
  display: flex;
  align-items: center;
  gap: $spacing-xs;
  flex-shrink: 0;
}

.icon-button {
  @include flex-center;
  @include focus-ring;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: $radius-full;
  background: transparent;
  color: $color-on-surface-variant;
  cursor: pointer;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-surface-container;
    color: $color-on-surface;
  }
}

.theme-switch {
  @include focus-ring;
  margin: 0 $spacing-xs;
  display: inline-flex;
  align-items: center;
  width: 44px;
  height: 24px;
  padding: $spacing-xs;
  border: none;
  border-radius: $radius-full;
  background-color: $color-primary;
  cursor: pointer;
  transition: background-color $motion-duration-base $motion-easing-standard;
}

.theme-thumb {
  @include flex-center;
  width: 16px;
  height: 16px;
  border-radius: $radius-full;
  background-color: $color-on-primary;
  color: $color-primary;
  transform: translateX(20px);
  transition: transform $motion-duration-base $motion-easing-standard;
}

.theme-thumb-dark {
  transform: translateX(0);
}

.avatar-button {
  @include flex-center;
  @include focus-ring;
  margin-left: $spacing-xs;
  width: 36px;
  height: 36px;
  border-radius: $radius-full;
  background-color: $color-primary-container;
  color: $color-on-primary-container;
  border: 1px solid $color-outline;
  cursor: pointer;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard,
    border-color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-primary;
    color: $color-on-primary;
    border-color: $color-primary;
  }
}
</style>

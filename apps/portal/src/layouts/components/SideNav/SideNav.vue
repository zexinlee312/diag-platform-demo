<template>
  <aside ref="sidebarRef" class="sidebar" :class="{ collapsed }">
    <!-- 停靠在侧边栏右边缘的展开/收起按钮：hover 侧边栏时显现 -->
    <el-tooltip
      :content="collapsed ? '展开导航栏' : '收起导航栏'"
      placement="right"
    >
      <button
        type="button"
        :aria-label="collapsed ? '展开导航栏' : '收起导航栏'"
        class="collapse-button"
        @click="handleToggleSidebar"
      >
        <el-icon
          :size="14"
          class="collapse-icon"
          :class="{ 'collapse-icon-flipped': collapsed }"
        >
          <ArrowLeft />
        </el-icon>
      </button>
    </el-tooltip>

    <div class="inner">
      <!-- 品牌头：Logo 尺寸与左偏移恒定不变，仅文字平滑淡入淡出 -->
      <div class="brand-header">
        <div class="brand-logo">
          <span>DH</span>
        </div>
        <div class="brand-name-wrap" :aria-hidden="collapsed">
          <span class="brand-name">DiagHub</span>
          <span class="brand-version">v{{ menuVersion }}</span>
        </div>
      </div>

      <!-- 双层平滑过渡舞台：展开态 Drawer 与收起态 Rail 交叉淡入淡出 -->
      <div class="nav-stage">
        <!-- 展开态：完整可折叠数据驱动导航抽屉 -->
        <div
          class="drawer-layer"
          :class="{ 'drawer-layer-hidden': collapsed }"
          :aria-hidden="collapsed"
        >
          <nav aria-label="主导航菜单" class="nav-list">
            <MenuTreeNode
              v-for="node in menuTree"
              :key="node.id"
              :node="node"
              :depth="0"
              :active-ids="activeIds"
              :expanded-map="expandedMap"
              :disabled="collapsed"
              @toggle="$emit('toggle-group', $event)"
              @select="$emit('select-menu', $event)"
            />
          </nav>

          <div class="drawer-footer">
            <button
              type="button"
              class="config-btn"
              :tabindex="collapsed ? -1 : 0"
              @click="$emit('open-config')"
            >
              <el-icon :size="16"><Setting /></el-icon>
              <span>菜单配置调试 (Mock)</span>
            </button>
          </div>
        </div>

        <!-- 收起态：Material 3 Navigation Rail（图标在上、短标签在下 + 右侧悬浮二级菜单） -->
        <div
          class="rail-layer"
          :class="{ 'rail-layer-hidden': !collapsed }"
          :aria-hidden="!collapsed"
        >
          <nav aria-label="主导航菜单" class="rail-list">
            <template v-for="item in menuTree" :key="item.id">
              <!-- 分组：Hover/Click 右侧悬浮弹出多级子菜单 -->
              <div
                v-if="item.type === 'group'"
                class="rail-group-wrapper"
                @mouseenter="handleOpenFloating(item.id)"
                @mouseleave="handleScheduleCloseFloating"
              >
                <button
                  type="button"
                  aria-haspopup="menu"
                  :aria-expanded="collapsed && floatingGroupKey === item.id"
                  :tabindex="collapsed ? 0 : -1"
                  class="rail-item"
                  :class="{ 'rail-item-active': isGroupActive(item) }"
                  @click="toggleFloating(item.id)"
                >
                  <div class="rail-indicator">
                    <MenuIcon :name="item.icon" :size="20" />
                  </div>
                  <span class="rail-label">{{ item.shortTitle || item.title.slice(0, 2) }}</span>
                </button>

                <FloatingSubMenu
                  :title="item.title"
                  :items="item.children || []"
                  :open="collapsed && floatingGroupKey === item.id"
                  :active-ids="activeIds"
                  @select="handleSelectFromFloating"
                />
              </div>

              <!-- 单项：图标在上、短标签在下 + Tooltip -->
              <el-tooltip
                v-else
                :content="item.title"
                placement="right"
                :show-after="450"
              >
                <button
                  type="button"
                  :tabindex="collapsed ? 0 : -1"
                  class="rail-item"
                  :class="{ 'rail-item-active': activeIds.includes(item.id) }"
                  @click="$emit('select-menu', item)"
                >
                  <div class="rail-indicator">
                    <MenuIcon :name="item.icon" :size="20" />
                  </div>
                  <span class="rail-label">{{ item.shortTitle || item.title.slice(0, 2) }}</span>
                </button>
              </el-tooltip>
            </template>

            <el-tooltip content="菜单配置调试 (Mock)" placement="right" :show-after="300">
              <button
                type="button"
                :tabindex="collapsed ? 0 : -1"
                class="rail-item rail-item-config"
                @click="$emit('open-config')"
              >
                <div class="rail-indicator">
                  <el-icon :size="18"><Setting /></el-icon>
                </div>
                <span class="rail-label">配置</span>
              </button>
            </el-tooltip>
          </nav>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { ArrowLeft, Setting } from '@element-plus/icons-vue';
import { sidebarCollapsed as collapsed, toggleSidebarCollapsed } from '@/composables/useAppState';
import MenuIcon from '@/menu/MenuIcon.vue';
import MenuTreeNode from '@/menu/MenuTreeNode.vue';
import { hasActiveDescendant } from '@/menu/mockMenuApi';
import FloatingSubMenu from './FloatingSubMenu.vue';

const props = defineProps({
  menuTree: { type: Array, default: () => [] },
  menuVersion: { type: String, default: '' },
  activeIds: { type: Array, default: () => [] },
  expandedMap: { type: Object, required: true },
});

const emit = defineEmits(['toggle-group', 'select-menu', 'open-config']);

const floatingGroupKey = ref(null);
const sidebarRef = ref(null);
let closeTimer = null;

function isGroupActive(item) {
  return hasActiveDescendant(item, props.activeIds);
}

function clearCloseTimer() {
  if (closeTimer !== null) {
    window.clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function handleOpenFloating(key) {
  clearCloseTimer();
  floatingGroupKey.value = key;
}

function handleScheduleCloseFloating() {
  clearCloseTimer();
  closeTimer = window.setTimeout(() => {
    floatingGroupKey.value = null;
  }, 120);
}

function toggleFloating(key) {
  floatingGroupKey.value = floatingGroupKey.value === key ? null : key;
}

function handleToggleSidebar() {
  clearCloseTimer();
  floatingGroupKey.value = null;
  toggleSidebarCollapsed();
}

function handleSelectFromFloating(node) {
  floatingGroupKey.value = null;
  emit('select-menu', node);
}

function handleClickOutside(event) {
  if (floatingGroupKey.value && sidebarRef.value && !sidebarRef.value.contains(event.target)) {
    floatingGroupKey.value = null;
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && floatingGroupKey.value) {
    floatingGroupKey.value = null;
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside);
  document.addEventListener('keydown', handleKeyDown);
});

onUnmounted(() => {
  clearCloseTimer();
  document.removeEventListener('mousedown', handleClickOutside);
  document.removeEventListener('keydown', handleKeyDown);
});
</script>

<style scoped lang="scss">
.sidebar {
  position: relative;
  z-index: 100;
  width: $sidebar-width;
  flex-shrink: 0;
  height: 100vh;
  background-color: $color-surface;
  border-right: 1px solid $color-outline-variant;
  display: flex;
  flex-direction: column;
  padding: $spacing-lg 0;
  transition: width $motion-duration-standard $motion-easing-standard;
}

.collapsed {
  width: $sidebar-collapsed-width;
}

.inner {
  display: flex;
  flex-direction: column;
  gap: $spacing-xl;
  width: 100%;
  height: 100%;
  min-height: 0;
}

// 品牌头：Logo 尺寸与左偏移恒定 (80 - 36) / 2 = 22px，0 跳动
.brand-header {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding-left: 22px;
  padding-right: $spacing-md;
  overflow: hidden;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand-logo {
  @include flex-center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: $radius-sm;
  background-color: $color-primary;
  color: $color-on-primary;
  @include text-label-lg;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.brand-name-wrap {
  display: flex;
  flex-direction: column;
  opacity: 1;
  transform: translateX(0);
  transition:
    opacity $motion-duration-base $motion-easing-decelerate 80ms,
    transform $motion-duration-base $motion-easing-decelerate 80ms;

  .collapsed & {
    opacity: 0;
    transform: translateX(-8px);
    pointer-events: none;
    transition:
      opacity $motion-duration-exit $motion-easing-accelerate 0ms,
      transform $motion-duration-exit $motion-easing-accelerate 0ms;
  }
}

.brand-name {
  @include text-title-md;
  color: $color-on-surface;
  line-height: 20px;
}

.brand-version {
  @include text-label-sm;
  color: $color-on-surface-variant;
  line-height: 14px;
}

// 停靠在右边缘的展开/收起按钮（hover 侧边栏显现）
.collapse-button {
  @include flex-center;
  @include focus-ring;
  position: absolute;
  right: -14px;
  top: 20px;
  z-index: 20;
  width: 28px;
  height: 28px;
  border-radius: $radius-full;
  background-color: $color-background;
  border: 1px solid $color-outline;
  color: $color-on-surface-variant;
  box-shadow: $shadow-card;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: scale(0.92);
  transition:
    opacity $motion-duration-base $motion-easing-standard,
    transform $motion-duration-base $motion-easing-standard,
    background-color $motion-duration-fast $motion-easing-standard,
    border-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard;

  .sidebar:hover &,
  &:focus-visible {
    opacity: 1;
    pointer-events: auto;
    transform: scale(1);
  }

  &:hover {
    background-color: $color-primary-container;
    border-color: $color-primary;
    color: $color-primary;
  }
}

.collapse-icon {
  transition: transform $motion-duration-standard $motion-easing-standard;
}

.collapse-icon-flipped {
  transform: rotate(180deg);
}

// 双层导航舞台
.nav-stage {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
}

.drawer-layer {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  opacity: 1;
  visibility: visible;
  transform: translateX(0);
  transition:
    opacity $motion-duration-base $motion-easing-decelerate 80ms,
    transform $motion-duration-base $motion-easing-decelerate 80ms,
    visibility 0ms linear 0ms;
}

.drawer-layer-hidden {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateX(-8px);
  transition:
    opacity $motion-duration-exit $motion-easing-accelerate 0ms,
    transform $motion-duration-exit $motion-easing-accelerate 0ms,
    visibility 0ms linear $motion-duration-exit;
}

.nav-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: $spacing-xs;
  width: $sidebar-width;
  padding: 0 $spacing-md;
}

.drawer-footer {
  width: $sidebar-width;
  padding: $spacing-md $spacing-md 0;
  border-top: 1px solid $color-outline-variant;
  flex-shrink: 0;
}

.config-btn {
  @include focus-ring;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $spacing-sm;
  padding: $spacing-sm $spacing-md;
  border-radius: $radius-full;
  border: 1px dashed $color-outline;
  background-color: $color-background;
  color: $color-on-surface-variant;
  @include text-label-md;
  cursor: pointer;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    border-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-primary-container;
    border-color: $color-primary;
    color: $color-on-primary-container;
  }
}

// 收起态 M3 Navigation Rail（保持 overflow: visible 以允许悬浮二级菜单溢出）
.rail-layer {
  position: relative;
  width: $sidebar-collapsed-width;
  opacity: 1;
  visibility: visible;
  transform: translateX(0);
  transition:
    opacity $motion-duration-base $motion-easing-decelerate 100ms,
    transform $motion-duration-base $motion-easing-decelerate 100ms,
    visibility 0ms linear 0ms;
}

.rail-layer-hidden {
  position: absolute;
  top: 0;
  left: 0;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateX(-6px);
  transition:
    opacity $motion-duration-exit $motion-easing-accelerate 0ms,
    transform $motion-duration-exit $motion-easing-accelerate 0ms,
    visibility 0ms linear $motion-duration-exit;
}

.rail-list {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $spacing-xs;
  width: $sidebar-collapsed-width;
  padding: 0 $spacing-sm;
}

.rail-group-wrapper {
  position: relative;
  width: 100%;
}

.rail-item {
  @include focus-ring;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  width: 100%;
  padding: 6px 0;
  border: none;
  border-radius: $radius-sm;
  background: transparent;
  color: $color-on-surface-variant;
  cursor: pointer;
  transition: color $motion-duration-fast $motion-easing-standard;

  &:hover .rail-indicator {
    background-color: $color-surface-container-high;
  }

  &:hover {
    color: $color-on-surface;
  }
}

.rail-indicator {
  @include flex-center;
  width: 56px;
  height: 32px;
  border-radius: $radius-full;
  transition: background-color $motion-duration-fast $motion-easing-standard;
}

.rail-item-active {
  color: $color-on-primary-container;

  .rail-indicator {
    background-color: $color-primary-container;
  }

  &:hover .rail-indicator {
    background-color: $color-primary-container;
  }
}

.rail-label {
  @include text-label-md;
  white-space: nowrap;
}

.rail-item-config {
  margin-top: $spacing-sm;
}
</style>

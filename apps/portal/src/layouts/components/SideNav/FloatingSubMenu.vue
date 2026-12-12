<template>
  <div
    role="menu"
    :aria-label="title"
    :aria-hidden="!open"
    class="popover-bridge"
    :class="{ 'popover-bridge-open': open }"
  >
    <div class="popover-card">
      <div class="popover-header">{{ title }}</div>
      <template v-for="child in items" :key="child.id">
        <!-- 二级分组小标题 + 递归子项 -->
        <template v-if="child.type === 'group'">
          <div class="popover-sub-header">{{ child.title }}</div>
          <button
            v-for="grand in child.children || []"
            :key="grand.id"
            type="button"
            role="menuitem"
            :tabindex="open ? 0 : -1"
            class="popover-link"
            :class="{ 'popover-link-active': activeIds.includes(grand.id) }"
            @click="$emit('select', grand)"
          >
            <span class="popover-link-left">
              <MenuIcon :name="grand.icon" :size="15" />
              <span class="popover-link-text">{{ grand.title }}</span>
            </span>
            <span class="mode-pill" :class="badgeClass(grand)">{{ badgeText(grand) }}</span>
          </button>
        </template>

        <!-- 普通子菜单项 -->
        <button
          v-else
          type="button"
          role="menuitem"
          :tabindex="open ? 0 : -1"
          class="popover-link"
          :class="{ 'popover-link-active': activeIds.includes(child.id) }"
          @click="$emit('select', child)"
        >
          <span class="popover-link-left">
            <MenuIcon :name="child.icon" :size="15" />
            <span class="popover-link-text">{{ child.title }}</span>
          </span>
          <span class="mode-pill" :class="badgeClass(child)">{{ badgeText(child) }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup>
import MenuIcon from '@/menu/MenuIcon.vue';

defineProps({
  title: { type: String, required: true },
  items: { type: Array, default: () => [] },
  open: { type: Boolean, default: false },
  activeIds: { type: Array, default: () => [] },
});

defineEmits(['select']);

function badgeClass(node) {
  if (node.runtime?.mode) return node.runtime.mode;
  if (node.action?.type === 'external_link') return 'external';
  if (node.action?.type === 'dispatch_command') return 'command';
  return 'builtin';
}

function badgeText(node) {
  const mode = node.runtime?.mode;
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  if (mode === 'builtin') return '基座';
  if (node.action?.type === 'external_link') return '外链';
  if (node.action?.type === 'dispatch_command') return '指令';
  return '动作';
}
</script>

<style scoped lang="scss">
.popover-bridge {
  position: absolute;
  left: 100%;
  top: 0;
  // 作为透明桥梁覆盖按钮与浮层间的留白，鼠标横向移入浮层时不断触
  padding-left: $spacing-lg;
  z-index: 120;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-6px);
  transition:
    opacity $motion-duration-base $motion-easing-standard,
    transform $motion-duration-base $motion-easing-standard;
}

.popover-bridge-open {
  opacity: 1;
  pointer-events: auto;
  transform: translateX(0);
}

.popover-card {
  min-width: 224px;
  background-color: $color-background;
  border: 1px solid $color-outline-variant;
  border-radius: $radius-md;
  box-shadow: $shadow-card;
  padding: $spacing-xs;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.popover-header {
  padding: $spacing-sm $spacing-md;
  border-bottom: 1px solid $color-outline-variant;
  @include text-label-lg;
  font-weight: 600;
  color: $color-on-surface;
  margin-bottom: 2px;
}

.popover-sub-header {
  padding: 6px $spacing-md 2px;
  @include text-label-sm;
  color: $color-on-surface-variant;
  opacity: 0.85;
}

.popover-link {
  @include focus-ring;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-sm;
  width: 100%;
  border: none;
  background: transparent;
  padding: 7px $spacing-md;
  border-radius: $radius-full;
  @include text-label-lg;
  color: $color-on-surface-variant;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color $motion-duration-fast $motion-easing-standard,
    color $motion-duration-fast $motion-easing-standard;

  &:hover {
    background-color: $color-surface-container;
    color: $color-on-surface;
  }
}

.popover-link-active {
  background-color: $color-primary-container;
  color: $color-on-primary-container;

  &:hover {
    background-color: $color-primary-container;
    color: $color-on-primary-container;
  }
}

.popover-link-left {
  display: inline-flex;
  align-items: center;
  gap: $spacing-sm;
  min-width: 0;
}

.popover-link-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.mode-pill {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: $radius-full;
  font-weight: 600;
  flex-shrink: 0;

  &.monorepo {
    background-color: $color-secondary-container;
    color: $color-on-secondary-container;
  }
  &.wujie {
    background-color: $color-success-container;
    color: $color-on-success-container;
  }
  &.iframe {
    background-color: $color-warning-container;
    color: $color-on-warning-container;
  }
  &.external {
    background-color: $color-primary-container;
    color: $color-on-primary-container;
  }
  &.command,
  &.builtin {
    background-color: $color-surface-container;
    color: $color-on-surface-variant;
  }
}
</style>

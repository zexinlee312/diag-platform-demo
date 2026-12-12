<template>
  <!-- 展开态可折叠分组卡片（支持多级递归与 grid-template-rows 平滑过渡） -->
  <div
    v-if="node.type === 'group'"
    class="group-card"
    :class="{ 'group-card-expanded': expanded, 'group-card-nested': depth > 0 }"
  >
    <button
      type="button"
      :aria-expanded="expanded"
      :tabindex="disabled ? -1 : 0"
      class="group-trigger"
      :class="{ 'group-trigger-active': groupActive }"
      @click="$emit('toggle', node.id)"
    >
      <span class="group-trigger-left">
        <MenuIcon v-if="node.icon" :name="node.icon" :size="18" class="nav-icon" />
        <span class="nav-text">{{ node.title }}</span>
      </span>
      <el-icon
        :size="16"
        class="expand-chevron"
        :class="{ 'expand-chevron-open': expanded }"
      >
        <ArrowDown />
      </el-icon>
    </button>

    <div
      class="sub-nav-collapse"
      :class="{ 'sub-nav-collapse-open': expanded }"
      :aria-hidden="disabled || !expanded"
    >
      <div class="sub-nav-inner">
        <div class="sub-nav-list">
          <MenuTreeNode
            v-for="child in node.children || []"
            :key="child.id"
            :node="child"
            :depth="depth + 1"
            :active-ids="activeIds"
            :expanded-map="expandedMap"
            :disabled="disabled || !expanded"
            @toggle="$emit('toggle', $event)"
            @select="$emit('select', $event)"
          />
        </div>
      </div>
    </div>
  </div>

  <!-- 叶子菜单项：M3 胶囊高亮 + 模式徽章 -->
  <button
    v-else
    type="button"
    :aria-current="isActive ? 'page' : undefined"
    :tabindex="disabled ? -1 : 0"
    class="nav-link"
    :class="{ 'nav-link-active': isActive, 'nav-link-sub': depth > 0 }"
    @click="$emit('select', node)"
  >
    <span class="nav-link-left">
      <MenuIcon :name="node.icon || 'box'" :size="depth > 0 ? 16 : 18" class="nav-icon" />
      <span class="nav-text">{{ node.title }}</span>
    </span>
    <span class="mode-badge" :class="badgeClass">{{ badgeText }}</span>
  </button>
</template>

<script setup>
import { computed } from 'vue';
import { ArrowDown } from '@element-plus/icons-vue';
import MenuIcon from './MenuIcon.vue';
import { hasActiveDescendant } from './mockMenuApi';

defineOptions({
  name: 'MenuTreeNode',
});

const props = defineProps({
  node: { type: Object, required: true },
  depth: { type: Number, default: 0 },
  activeIds: { type: Array, default: () => [] },
  expandedMap: { type: Object, required: true },
  disabled: { type: Boolean, default: false },
});

defineEmits(['toggle', 'select']);

const expanded = computed(() => {
  if (props.node.id in props.expandedMap) {
    return props.expandedMap[props.node.id];
  }
  return props.node.defaultExpanded !== false;
});

const isActive = computed(() => props.activeIds.includes(props.node.id));
const groupActive = computed(() => hasActiveDescendant(props.node, props.activeIds));

const badgeClass = computed(() => {
  const mode = props.node.runtime?.mode;
  if (mode) return mode;
  const act = props.node.action?.type;
  if (act === 'external_link') return 'external';
  if (act === 'dispatch_command') return 'command';
  return 'builtin';
});

const badgeText = computed(() => {
  const mode = props.node.runtime?.mode;
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  if (mode === 'builtin') return '基座';
  const act = props.node.action?.type;
  if (act === 'external_link') return '外链';
  if (act === 'dispatch_command') return '指令';
  return '动作';
});
</script>

<style scoped lang="scss">
.nav-link {
  @include focus-ring;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-sm;
  width: 100%;
  border: none;
  background: transparent;
  padding: $spacing-sm $spacing-md;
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

.nav-link-sub {
  padding: 6px $spacing-md;

  &:hover {
    background-color: $color-background;
  }
}

.nav-link-active {
  background-color: $color-primary-container;
  color: $color-on-primary-container;

  &:hover {
    background-color: $color-primary-container;
    color: $color-on-primary-container;
  }
}

.nav-link-left {
  display: flex;
  align-items: center;
  gap: $spacing-md;
  min-width: 0;
}

.nav-icon {
  flex-shrink: 0;
}

.nav-text {
  overflow: hidden;
  text-overflow: ellipsis;
}

.group-card {
  border-radius: $radius-sm;
  border: 1px solid transparent;
  background-color: transparent;
  display: flex;
  flex-direction: column;
  transition:
    background-color $motion-duration-base $motion-easing-standard,
    border-color $motion-duration-base $motion-easing-standard;
}

.group-card-expanded {
  background-color: $color-surface-container;
  border-color: $color-outline-variant;
}

.group-card-nested.group-card-expanded {
  background-color: $color-background;
}

.group-trigger {
  @include flex-between;
  @include focus-ring;
  width: 100%;
  border: none;
  background: transparent;
  padding: calc($spacing-sm - 1px) calc($spacing-md - 1px);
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

.group-trigger-active {
  color: $color-primary;

  &:hover {
    color: $color-primary;
  }
}

.group-trigger-left {
  display: flex;
  align-items: center;
  gap: $spacing-md;
  min-width: 0;
}

.expand-chevron {
  flex-shrink: 0;
  transition: transform $motion-duration-base $motion-easing-standard;
}

.expand-chevron-open {
  transform: rotate(180deg);
}

.sub-nav-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows $motion-duration-base $motion-easing-standard,
    opacity $motion-duration-base $motion-easing-standard;
}

.sub-nav-collapse-open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.sub-nav-inner {
  overflow: hidden;
  min-height: 0;
}

.sub-nav-list {
  display: flex;
  flex-direction: column;
  gap: $spacing-xs;
  padding: $spacing-xs $spacing-sm $spacing-sm $spacing-lg;
}

.mode-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: $radius-full;
  font-weight: 600;
  white-space: nowrap;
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
  &.builtin {
    background-color: $color-surface-container-high;
    color: $color-on-surface-variant;
  }
  &.external {
    background-color: $color-primary-container;
    color: $color-on-primary-container;
  }
  &.command {
    background-color: $color-surface-container-high;
    color: $color-on-surface-variant;
  }
}
</style>

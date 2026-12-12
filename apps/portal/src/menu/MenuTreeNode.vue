<template>
  <div class="tree-node">
    <!-- 可折叠菜单分组 -->
    <template v-if="node.type === 'group'">
      <button
        class="group-header"
        :style="{ paddingLeft: `${8 + depth * 12}px` }"
        @click="toggleExpand(node.id)"
      >
        <span class="group-left">
          <MenuIcon v-if="node.icon" :name="node.icon" class="group-icon" />
          <span class="group-title">{{ node.title }}</span>
        </span>
        <span class="chevron" :class="{ expanded: isExpanded(node) }">▸</span>
      </button>

      <div v-show="isExpanded(node)" class="group-children">
        <MenuTreeNode
          v-for="child in node.children || []"
          :key="child.id"
          :node="child"
          :depth="depth + 1"
          :active-id="activeId"
          :drawer-id="drawerId"
          :expanded-map="expandedMap"
          @toggle="$emit('toggle', $event)"
          @select="$emit('select', $event)"
        />
      </div>
    </template>

    <!-- 叶子菜单项 -->
    <button
      v-else
      class="menu-item"
      :class="{
        active: activeId === node.id || drawerId === node.id,
      }"
      :style="{ paddingLeft: `${10 + depth * 12}px` }"
      @click="$emit('select', node)"
    >
      <div class="menu-item-row">
        <span class="menu-item-left">
          <MenuIcon :name="node.icon || 'box'" />
          <span class="menu-name">{{ node.title }}</span>
          <span v-if="node.badge" class="item-badge" :class="node.badge.tone || 'info'">
            {{ node.badge.text }}
          </span>
        </span>
        <span class="mode-badge" :class="badgeClass">{{ badgeText }}</span>
      </div>
      <div v-if="node.subtitle" class="menu-sub">{{ node.subtitle }}</div>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import MenuIcon from './MenuIcon.vue';

defineOptions({
  name: 'MenuTreeNode',
});

const props = defineProps({
  node: { type: Object, required: true },
  depth: { type: Number, default: 0 },
  activeId: { type: String, default: '' },
  drawerId: { type: String, default: '' },
  expandedMap: { type: Object, required: true },
});

const emit = defineEmits(['toggle', 'select']);

function isExpanded(node) {
  if (node.id in props.expandedMap) {
    return props.expandedMap[node.id];
  }
  return node.defaultExpanded !== false;
}

function toggleExpand(id) {
  emit('toggle', id);
}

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

<style scoped>
.tree-node {
  margin-bottom: 2px;
}
.group-header {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 10px;
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
  margin-top: 6px;
}
.group-header:hover {
  color: #e2e8f0;
  background: rgba(255, 255, 255, 0.04);
}
.group-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.group-icon {
  opacity: 0.8;
}
.group-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.chevron {
  font-size: 11px;
  transition: transform 0.15s ease;
  opacity: 0.75;
}
.chevron.expanded {
  transform: rotate(90deg);
}
.group-children {
  margin-top: 2px;
}
.menu-item {
  width: 100%;
  text-align: left;
  background: transparent;
  border: 1px solid transparent;
  color: #cbd5e1;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  margin-bottom: 3px;
  transition: background 0.15s;
}
.menu-item:hover {
  background: #1e293b;
}
.menu-item.active {
  background: #1d4ed8;
  color: #fff;
}
.menu-item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.menu-item-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.menu-name {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-badge {
  font-size: 9px;
  padding: 1px 5px;
  border-radius: 4px;
  font-weight: 700;
  flex-shrink: 0;
}
.item-badge.info {
  background: #0284c7;
  color: #e0f2fe;
}
.item-badge.warn {
  background: #b45309;
  color: #fef3c7;
}
.menu-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 3px;
  padding-left: 22px;
}
.menu-item.active .menu-sub {
  color: #dbeafe;
}
.mode-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}
.mode-badge.monorepo {
  background: #581c87;
  color: #e9d5ff;
}
.mode-badge.wujie {
  background: #065f46;
  color: #6ee7b7;
}
.mode-badge.iframe {
  background: #92400e;
  color: #fde68a;
}
.mode-badge.builtin {
  background: #334155;
  color: #e2e8f0;
}
.mode-badge.external {
  background: #1e3a8a;
  color: #bfdbfe;
}
.mode-badge.command {
  background: #3f3f46;
  color: #f4f4f5;
}
</style>

<template>
  <nav v-if="items.length > 0" aria-label="Breadcrumb" class="breadcrumb">
    <template v-for="(node, index) in items" :key="node.id">
      <el-icon v-if="index > 0" :size="16" class="separator">
        <ArrowRight />
      </el-icon>
      <h1 v-if="index === items.length - 1" class="current-title">{{ node.title }}</h1>
      <span v-else class="parent-item">{{ node.title }}</span>
    </template>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { ArrowRight } from '@element-plus/icons-vue';
import { getBreadcrumbsById } from '@/menu/mockMenuApi';

const props = defineProps({
  menuTree: { type: Array, default: () => [] },
  activeId: { type: String, default: '' },
});

const items = computed(() => getBreadcrumbsById(props.menuTree, props.activeId));
</script>

<style scoped lang="scss">
.breadcrumb {
  display: flex;
  align-items: center;
  gap: $spacing-sm;
}

.parent-item {
  @include text-label-lg;
  color: $color-on-surface-variant;
}

.separator {
  color: $color-on-surface-variant;
  flex-shrink: 0;
}

.current-title {
  @include text-title-md;
  color: $color-on-surface;
  margin: 0;
}
</style>

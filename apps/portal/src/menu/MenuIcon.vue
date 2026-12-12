<template>
  <img v-if="isImageUrl" :src="name" alt="" class="menu-icon-img" />
  <el-icon v-else :size="size" class="menu-icon-el">
    <component :is="iconComponent" />
  </el-icon>
</template>

<script setup>
import { computed } from 'vue';
import {
  Box,
  Camera,
  Connection,
  Cpu,
  Document,
  FirstAidKit,
  Folder,
  Grid,
  Link,
  Monitor,
  Odometer,
  Operation,
  Share,
} from '@element-plus/icons-vue';

const props = defineProps({
  name: {
    type: String,
    default: 'box',
  },
  size: {
    type: Number,
    default: 18,
  },
});

const ICON_MAP = {
  'layout-dashboard': Odometer,
  'heart-pulse': FirstAidKit,
  'file-search': Document,
  'git-branch': Share,
  terminal: Monitor,
  camera: Camera,
  'external-link': Link,
  sliders: Operation,
  folder: Folder,
  box: Box,
  cpu: Cpu,
  connection: Connection,
};

const isImageUrl = computed(
  () =>
    typeof props.name === 'string' &&
    (props.name.startsWith('http://') ||
      props.name.startsWith('https://') ||
      props.name.startsWith('/'))
);

const iconComponent = computed(() => ICON_MAP[props.name] || Grid);
</script>

<style scoped lang="scss">
.menu-icon-el {
  flex-shrink: 0;
  vertical-align: middle;
}

.menu-icon-img {
  width: 18px;
  height: 18px;
  object-fit: contain;
  flex-shrink: 0;
  border-radius: $radius-xs;
}
</style>

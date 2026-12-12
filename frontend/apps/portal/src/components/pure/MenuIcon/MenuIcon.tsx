import { computed, defineComponent, h, type Component } from 'vue';
import { ElIcon } from 'element-plus';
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
import './MenuIcon.scss';

const ICON_MAP: Record<string, Component> = {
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

export default defineComponent({
  name: 'MenuIcon',
  props: {
    name: {
      type: String,
      default: 'box',
    },
    size: {
      type: Number,
      default: 18,
    },
  },
  setup(props) {
    const isImageUrl = computed(
      () =>
        typeof props.name === 'string' &&
        (props.name.startsWith('http://') ||
          props.name.startsWith('https://') ||
          props.name.startsWith('/'))
    );

    const IconComp = computed(() => ICON_MAP[props.name] || Grid);

    return () =>
      isImageUrl.value ? (
        <img src={props.name} alt="" class="pfdt-portal-menu-icon-img" />
      ) : (
        <ElIcon size={props.size} class="pfdt-portal-menu-icon-el">
          {h(IconComp.value)}
        </ElIcon>
      );
  },
});

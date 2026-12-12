import { computed, defineComponent, type PropType } from 'vue';
import type { MenuNode, MenuRuntimeMode } from '@/models/menu';
import './ModeBadge.scss';

export function getModeLabel(mode?: MenuRuntimeMode): string {
  if (mode === 'monorepo') return 'Monorepo';
  if (mode === 'wujie') return '微前端';
  if (mode === 'iframe') return 'iframe';
  return '基座';
}

export function getMenuBadgeMeta(node: MenuNode): { variant: string; text: string } {
  const mode = node.runtime?.mode;
  if (mode) {
    return { variant: mode, text: getModeLabel(mode) };
  }
  const act = node.action?.type;
  if (act === 'external_link') return { variant: 'external', text: '外链' };
  if (act === 'dispatch_command') return { variant: 'command', text: '指令' };
  return { variant: 'builtin', text: '动作' };
}

export default defineComponent({
  name: 'ModeBadge',
  props: {
    node: {
      type: Object as PropType<MenuNode>,
      required: true,
    },
  },
  setup(props) {
    const meta = computed(() => getMenuBadgeMeta(props.node));

    return () => (
      <span class={`pfdt-portal-mode-badge pfdt-portal-mode-badge--${meta.value.variant}`}>
        {meta.value.text}
      </span>
    );
  },
});

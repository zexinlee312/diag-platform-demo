import { defineAsyncComponent, type Component } from 'vue';

export const MONOREPO_COMPONENT_MAP: Record<string, Component> = {
  'tool-health': defineAsyncComponent(() => import('@diag/tool-health')),
};

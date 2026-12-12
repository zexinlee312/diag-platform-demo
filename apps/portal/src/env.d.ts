/// <reference types="vite/client" />

declare module '*.scss' {
  const styles: Record<string, string>;
  export default styles;
}

declare module '*.css' {}

declare module '@diag/tool-health' {
  import type { DefineComponent } from 'vue';
  const HealthCheck: DefineComponent<Record<string, never>>;
  export default HealthCheck;
  export { HealthCheck };
}

declare module '@diag/sdk' {
  export const MSG_TYPE: {
    CONTEXT_SYNC: string;
    NAVIGATE_TOOL: string;
    GLOBAL_NOTIFY: string;
    OPEN_GLOBAL_MODAL: string;
    REQUEST_CONTEXT: string;
  };

  export interface MonorepoBridgeOptions {
    getContext: () => Record<string, unknown>;
    onNavigate?: (toolId: string, params?: Record<string, string>) => void;
    onNotify?: (payload: { toolId: string; level: string; message: string }) => void;
    onOpenModal?: (payload: {
      toolId: string;
      title: string;
      content: string;
      meta?: Record<string, unknown>;
    }) => void;
  }

  export interface MonorepoBridge {
    getContext: () => Record<string, unknown>;
    subscribeContext: (cb: (ctx: Record<string, unknown>) => void) => () => void;
    subscribeNavParams: (toolId: string, cb: (params: Record<string, string>) => void) => () => void;
    getNavParams: (toolId: string) => Record<string, string>;
    emitNavigate: (toolId: string, params?: Record<string, string>) => void;
    emitNotify: (payload: { toolId: string; level: string; message: string }) => void;
    emitOpenModal: (payload: {
      toolId: string;
      title: string;
      content: string;
      meta?: Record<string, unknown>;
    }) => void;
    syncContext: (nextCtx: Record<string, unknown>) => void;
    pushNavParams: (toolId: string, params?: Record<string, string>) => void;
  }

  export function initMonorepoBridge(options: MonorepoBridgeOptions): MonorepoBridge;
}

declare module 'wujie-vue3' {
  import type { App, DefineComponent } from 'vue';
  export interface WujieVueComponent extends DefineComponent<Record<string, any>> {
    bus: {
      $on: (event: string, fn: (...args: any[]) => void) => void;
      $off: (event: string, fn: (...args: any[]) => void) => void;
      $emit: (event: string, ...args: any[]) => void;
    };
    destroyApp: (name: string) => void;
    preloadApp: (options: Record<string, any>) => void;
    setupApp: (options: Record<string, any>) => void;
    install: (app: App) => void;
  }
  const WujieVue: WujieVueComponent;
  export default WujieVue;
}

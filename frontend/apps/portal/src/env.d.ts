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

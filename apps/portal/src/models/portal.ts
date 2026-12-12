export type ThemeMode = 'light' | 'dark';

export interface GlobalContext {
  cluster: string;
  node: string;
  timeRange: string;
  theme: ThemeMode;
  operator: string;
  [key: string]: string;
}

export interface GlobalModalPayload {
  toolId: string;
  title: string;
  content: string;
  meta?: Record<string, unknown>;
}

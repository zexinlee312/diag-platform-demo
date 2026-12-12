export type MenuNodeType = 'group' | 'item';

export type MenuActionType =
  | 'open_tab'
  | 'open_drawer'
  | 'external_link'
  | 'dispatch_command';

export type MenuRuntimeMode = 'builtin' | 'monorepo' | 'wujie' | 'iframe';

export interface MenuBadge {
  text: string;
  tone?: 'info' | 'warn';
}

export interface MenuAction {
  type: MenuActionType;
  keepAlive?: boolean;
  defaultParams?: Record<string, string>;
  drawerWidth?: string;
  url?: string;
  target?: '_blank' | '_self';
  command?: string;
  confirmText?: string;
}

export interface MenuRuntime {
  mode: MenuRuntimeMode;
  componentKey?: string;
  entry?: string;
  preload?: boolean;
  syncRoute?: boolean;
  sandbox?: string;
}

export interface MenuNode {
  id: string;
  type: MenuNodeType;
  title: string;
  shortTitle?: string;
  subtitle?: string;
  icon?: string;
  badge?: MenuBadge;
  order?: number;
  visible?: boolean;
  defaultExpanded?: boolean;
  children?: MenuNode[];
  action?: MenuAction;
  runtime?: MenuRuntime;
}

export interface MenuPayload {
  version: string;
  menus: MenuNode[];
}

export interface BreadcrumbItem {
  id: string;
  title: string;
}

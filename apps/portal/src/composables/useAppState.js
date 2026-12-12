import { reactive, ref } from 'vue';

const STORAGE_THEME_KEY = 'diaghub_theme_mode';
const STORAGE_COLLAPSED_KEY = 'diaghub_sidebar_collapsed';

function syncDocumentTheme(mode) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = mode;
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}

const initialTheme =
  (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_THEME_KEY)) === 'dark'
    ? 'dark'
    : 'light';

syncDocumentTheme(initialTheme);

export const sidebarCollapsed = ref(
  typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_COLLAPSED_KEY) === 'true'
);

export const globalContext = reactive({
  cluster: 'prod-cn-east-01',
  node: 'node-k8s-worker-04',
  timeRange: '15m',
  theme: initialTheme,
  operator: 'platform-admin',
});

export function toggleThemeMode() {
  const next = globalContext.theme === 'dark' ? 'light' : 'dark';
  globalContext.theme = next;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_THEME_KEY, next);
  }
  syncDocumentTheme(next);
}

export function toggleSidebarCollapsed() {
  const next = !sidebarCollapsed.value;
  sidebarCollapsed.value = next;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_COLLAPSED_KEY, String(next));
  }
}

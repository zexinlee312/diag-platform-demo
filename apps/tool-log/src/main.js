import { createApp } from 'vue';
import App from './App.vue';

// 纯 iframe 接入模式下，子服务无需任何微前端生命周期钩子改造，保持标准 SPA 入口即可
createApp(App).mount('#app');

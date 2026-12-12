import { resolve } from 'path';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';

export default defineConfig({
  plugins: [vue(), vueJsx()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, './src'),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        // 自动向所有 scss 文件注入 Material 3 变量与 Mixin
        additionalData: `@use "@/assets/style/variables.scss" as *;`,
      },
    },
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      // 前端独立子服务同域代理
      '/micro/tool-log': {
        target: 'http://127.0.0.1:5174',
        changeOrigin: true,
        ws: true,
      },
      '/micro/tool-metrics': {
        target: 'http://127.0.0.1:5175',
        changeOrigin: true,
        ws: true,
      },
      '/embed/tool-terminal': {
        target: 'http://127.0.0.1:5176',
        changeOrigin: true,
        ws: true,
      },
      // FastAPI 后端微服务同域代理
      '/api/portal': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
      '/api/workspace': {
        target: 'http://127.0.0.1:8002',
        changeOrigin: true,
      },
      '/api/knowledge': {
        target: 'http://127.0.0.1:8003',
        changeOrigin: true,
      },
    },
  },
});

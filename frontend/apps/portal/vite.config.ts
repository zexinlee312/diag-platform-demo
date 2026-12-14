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
      // iframe 独立子应用同域代理
      '/embed/tool-inspector': {
        target: 'http://127.0.0.1:5177',
        changeOrigin: true,
        ws: true,
      },
      '/embed/tool-terminal': {
        target: 'http://127.0.0.1:5176',
        changeOrigin: true,
        ws: true,
      },
      // FastAPI 模块化单体后端统一代理 (port 8000)
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});

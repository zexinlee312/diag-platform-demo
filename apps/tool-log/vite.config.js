import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: '/tools/tool-log/',
  plugins: [vue()],
  server: {
    port: 5174,
  },
});

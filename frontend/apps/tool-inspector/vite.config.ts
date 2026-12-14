import { defineConfig } from 'vite';

export default defineConfig({
  base: '/embed/tool-inspector/',
  server: {
    port: 5177,
    cors: true,
  },
});

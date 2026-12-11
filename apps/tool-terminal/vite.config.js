import { defineConfig } from 'vite';

export default defineConfig({
  base: '/embed/tool-terminal/',
  server: {
    port: 5176,
    cors: true,
  },
});

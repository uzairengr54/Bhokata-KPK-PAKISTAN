import { defineConfig } from 'vite';

// base './' makes the build work on GitHub Pages under /<repo-name>/ and on any static host
export default defineConfig({
  base: './',
  server: { port: 5173, host: true },
  build: { chunkSizeWarningLimit: 1500 },
});

import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// Relative base so the build works on GitHub Pages (/Mormon-Pioneer/) and any other host.
// Two pages: the 2D Chapter One (index.html) and the 3D look test (walk3d.html).
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 2000, target: ['es2020', 'safari15'],
    rollupOptions: { input: { main: resolve(__dirname, 'index.html'), walk3d: resolve(__dirname, 'walk3d.html'), ice: resolve(__dirname, 'ice.html') } },
  },
});

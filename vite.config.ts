import { defineConfig } from 'vite';
// Relative base so the build works on GitHub Pages (/Mormon-Pioneer/) and any other host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 2000 } });

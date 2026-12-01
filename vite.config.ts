import { defineConfig } from 'vite';

// API_PORT lets several dev servers run side by side (one per session/worktree).
const apiPort = process.env.API_PORT || '8420';

export default defineConfig({
  server: {
    port: Number(process.env.WEB_PORT || 5420),
    proxy: { '/api': `http://localhost:${apiPort}` }
  },
  test: { environment: 'node' }
} as any);

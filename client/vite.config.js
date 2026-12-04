import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser only ever calls /api on its own origin. In development Vite
// forwards those calls to the backend, so the login cookie is same-origin
// and no backend URL or key appears in browser code.
const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: apiTarget } },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.js',
    include: ['tests/**/*.test.{js,jsx}'],
  },
});

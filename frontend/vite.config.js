import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// In dev, /api is proxied to the Express backend so no CORS setup is needed.
// Override the target with API_PROXY_TARGET (e.g. when the backend runs on another port).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { '/api': process.env.API_PROXY_TARGET || 'http://localhost:4000' } },
  test: { environment: 'node', include: ['tests/**/*.test.{js,jsx}'] },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // In development the browser calls /api on the Vite server, which forwards to Express.
    // Same origin from the browser's point of view, so no CORS issues.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});

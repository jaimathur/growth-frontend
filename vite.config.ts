import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), documentation: resolve(__dirname, 'documentation.html') },
    },
  },
  server: {
    // Dev: forward /api to the FastAPI server so the browser sees a single origin (no CORS needed).
    proxy: { '/api': 'http://localhost:8000' },
  },
});

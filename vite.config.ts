import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Adds a Content-Security-Policy to the built pages. It is generated here rather than written in
 * vercel.json because it has to name the exact API address, which is a build setting. vercel.json
 * sends a second policy as a header for the parts a <meta> tag cannot express; browsers enforce both.
 */
function contentSecurityPolicy(apiBaseUrl: string | undefined): Plugin {
  const api = apiBaseUrl?.startsWith('http') ? ` ${new URL(apiBaseUrl).origin}` : '';
  const policy = [
    "default-src 'none'",
    "script-src 'self'", // no inline scripts: injected markup cannot run code
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self'${api}`, // and nothing can send data anywhere else
    "form-action 'self'",
    "base-uri 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build', // the dev server injects inline styles
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [tailwindcss(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_API_BASE_URL)],
  build: {
    rollupOptions: {
      input: { main: resolve(__dirname, 'index.html'), documentation: resolve(__dirname, 'documentation.html') },
    },
  },
  server: {
    // Dev: forward /api to the FastAPI server so the browser sees a single origin (no CORS needed).
    proxy: { '/api': 'http://localhost:8000' },
  },
  preview: { proxy: { '/api': 'http://localhost:8000' } },
  test: { include: ['tests/unit/**/*.test.ts'] },
}));

import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { hashedNames, pageHeads } from './scripts/vite-plugins';
import { fileOf, PAGES } from './src/site/pages';

export default defineConfig({
  plugins: [hashedNames(), pageHeads()],
  build: {
    target: 'es2022',
    rollupOptions: { input: PAGES.map((p) => resolve(import.meta.dirname, fileOf(p.path))) },
  },
  server: { port: 4173 },
  preview: { port: 4173 },
});

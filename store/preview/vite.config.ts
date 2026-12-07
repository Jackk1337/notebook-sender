import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import path from 'node:path';

const repo = path.resolve(import.meta.dirname, '../..');

export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [preact()],
  resolve: { alias: { '@': repo, 'wxt/browser': path.join(import.meta.dirname, 'browser-shim.ts') } },
  build: { outDir: path.join(import.meta.dirname, 'dist'), emptyOutDir: true, target: 'esnext' },
});

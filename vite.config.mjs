import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.join(rootDir, 'src'),
  base: './',
  publicDir: false,
  build: {
    outDir: path.join(rootDir, 'renderer-dist'),
    emptyOutDir: true,
    target: 'esnext',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});

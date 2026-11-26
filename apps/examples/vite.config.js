import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// https://vitejs.dev/config/
export default defineConfig({
  root: 'src',
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  resolve: {
    alias: [
      {
        find: '@react-pdf/render-libpdf',
        replacement: path.resolve(
          dirname,
          '../../packages/render-libpdf/lib/index.js',
        ),
      },
      { find: 'stream', replacement: require.resolve('stream-browserify') },
      { find: 'buffer', replacement: require.resolve('buffer/') },
    ],
    conditions: ['browser'],
    mainFields: ['browser', 'module', 'main'],
  },
});
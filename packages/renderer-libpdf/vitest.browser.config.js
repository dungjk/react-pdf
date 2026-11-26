import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const dirname = path.dirname(fileURLToPath(import.meta.url));

const renderLibpdfAlias = {
  find: '@react-pdf/render-libpdf',
  replacement: path.resolve(dirname, '../render-libpdf/lib/index.js'),
};

const reactAliases =
  process.env.REACT_VERSION && process.env.REACT_VERSION !== '18'
    ? [
        {
          find: 'react/jsx-dev-runtime',
          replacement: `react-${process.env.REACT_VERSION}/jsx-dev-runtime`,
        },
        {
          find: 'react',
          replacement: `react-${process.env.REACT_VERSION}`,
        },
        {
          find: 'react-dom',
          replacement: `react-dom-${process.env.REACT_VERSION}`,
        },
      ]
    : [];

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [renderLibpdfAlias, ...reactAliases],
    conditions: ['browser'],
    mainFields: ['browser'],
  },
  test: {
    environment: './tests/environment/jsdom.js',
    setupFiles: ['vitest.setup.js'],
    include: ['tests/{components,dom,usePDF}.test.*'],
    watch: false,
  },
});

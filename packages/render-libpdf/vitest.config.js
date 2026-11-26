import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'tests/**/*.{test,spec}.?(c|m)[jt]s?(x)',
      'src/libpdf/__tests__/*.{test,spec}.?(c|m)[jt]s?(x)',
    ],
    watch: false,
  },
});
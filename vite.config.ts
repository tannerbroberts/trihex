import { defineConfig } from 'vite';
export default defineConfig({
  root: '.',
  server: { host: true },
  build: { outDir: 'dist' },
  test: { include: ['tests/**/*.test.ts'] },
} as any);

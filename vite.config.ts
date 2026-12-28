import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the site works from any GitHub Pages address.
  base: './',
  plugins: [react()],
  // Keep icons as separate files, exactly as exported from Figma.
  build: { assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] },
});

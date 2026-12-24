import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base: the same build works at a domain root (Vercel, Netlify) or under a sub-path (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});

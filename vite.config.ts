import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Release builds (VITE_RELEASE=1) leave out the developer menu.
const devTools = process.env.VITE_RELEASE !== '1';

export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __DEV_TOOLS__: JSON.stringify(devTools) },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        manualChunks: (id: string) => {
          if (/node_modules\/(three|postprocessing|n8ao)\//.test(id)) return 'engine';
          if (/node_modules\/(react|react-dom|scheduler|zustand)\//.test(id)) return 'interface';
          return undefined;
        },
      },
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});

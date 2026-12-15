import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' genera assets relativos, válidos en cualquier ruta de Render Static Site.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
});

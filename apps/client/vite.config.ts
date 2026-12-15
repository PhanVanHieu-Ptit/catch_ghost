import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    rollupOptions: {
      output: {
        // Keep the WASM-bearing module independently cacheable from touch/UI changes.
        manualChunks(id) {
          if (id.includes('@dimforge/rapier3d-compat')) return 'physics-rapier';
        },
      },
    },
  },
});

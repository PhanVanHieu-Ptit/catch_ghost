import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const publicEnv = loadEnv(mode, process.cwd(), 'VITE_');
  if (Object.keys(publicEnv).some((key) => !['VITE_SERVER_URL', 'VITE_LOG_LEVEL'].includes(key)))
    throw new Error('Only the documented public VITE variables may be bundled');
  return {
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    envPrefix: ['VITE_SERVER_URL', 'VITE_LOG_LEVEL'],
    server: { host: process.env.CLIENT_DEV_HOST ?? '127.0.0.1', port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
    build: {
      outDir: mode === 'lite' ? '../../dist/lite' : 'dist',
      emptyOutDir: true,
      rollupOptions: {
        output: {
          // Keep the WASM-bearing module independently cacheable from touch/UI changes.
          manualChunks(id) {
            if (id.includes('@dimforge/rapier3d-compat')) return 'physics-rapier';
          },
        },
      },
    },
  };
});

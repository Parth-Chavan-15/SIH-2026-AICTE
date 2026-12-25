import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    test: {
      testTimeout: 15000,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['recharts', 'react-is'],
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 35 },
              { name: 'vendor-charts', test: /node_modules[\\/](recharts|d3-.*|victory-vendor)[\\/]/, priority: 30 },
              { name: 'vendor-zod', test: /node_modules[\\/]zod[\\/]/, priority: 25 },
              { name: 'app-nsws', test: /src[\\/]features[\\/]nsws[\\/]/, priority: 22 },
              { name: 'app-portal', test: /src[\\/]features[\\/](applications|institution|documents|compliance)[\\/]/, priority: 20 },
              { name: 'app-authority', test: /src[\\/]features[\\/](scrutiny|evc|ro|ca|admin|audit|reports|pendency|portalImport|regulatory)[\\/]/, priority: 15 },
            ],
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

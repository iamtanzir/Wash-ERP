import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  const isHmrDisabled = process.env.DISABLE_HMR === 'true';

  return {
    plugins: [react(), tailwindcss()],
    define: {
      global: 'globalThis',
      'process.browser': 'true',
    },
    optimizeDeps: {
      include: ['xlsx'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: isHmrDisabled ? { overlay: false } : true,
      watch: {
        ignored: isHmrDisabled ? ['**/*'] : undefined,
      },
    },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 600,
      // Parcel-style automatic small-asset inlining (< 4 KB) & lean module preload
      assetsInlineLimit: 4096,
      modulePreload: { polyfill: false },
      // Lightning CSS (Rust-powered CSS transformer & ultra-fast minifier)
      cssCodeSplit: true,
      cssMinify: 'lightningcss',
      minify: 'esbuild',
      reportCompressedSize: true,
      rollupOptions: {
        treeshake: {
          preset: 'recommended',
          propertyReadSideEffects: false,
        },
        output: {
          compact: true,
          experimentalMinChunkSize: 10000,
          manualChunks(id) {
            if (id.includes('node_modules')) {
              // Core React runtime (long-term content-hashed cache)
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              // CoffeeScript compiler (100% lazy-loaded on demand, 0 KB initial load)
              if (id.includes('coffeescript')) {
                return 'vendor-coffeescript';
              }
              // Heavy Sheet & CSV parsing (isolated and dynamically imported on click)
              if (id.includes('xlsx') || id.includes('papaparse')) {
                return 'vendor-sheets';
              }
              // Parquet columnar engine (isolated lazy chunk, 0 KB initial load)
              if (id.includes('hyparquet')) {
                return 'vendor-parquet';
              }
              // D3 force/graph engine (loaded only on Planning / Flow graph routes)
              if (id.includes('/d3') || id.includes('d3-')) {
                return 'vendor-d3';
              }
              // Recharts (loaded only on chart routes)
              if (id.includes('recharts')) {
                return 'vendor-charts';
              }
              // UI Animation Engine (loaded only on animated routes)
              if (id.includes('motion') || id.includes('framer-motion')) {
                return 'vendor-motion';
              }
              // Query & State Caching
              if (id.includes('@tanstack')) {
                return 'vendor-query';
              }
              // Lucide Icons
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              // Core React Router
              if (id.includes('react-router')) {
                return 'vendor-router';
              }
              // QR Code generator (loaded only in Admin when generating QR)
              if (id.includes('qrcode')) {
                return 'vendor-qr';
              }
              // Lightweight UI Utilities
              if (id.includes('clsx') || id.includes('tailwind-merge') || id.includes('sonner')) {
                return 'vendor-ui';
              }
              return 'vendor-core';
            }
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          entryFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
    },
    esbuild: {
      drop: ['debugger'],
      legalComments: 'none',
      treeShaking: true,
    },
  };
});

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      preserveEntrySignatures: false,
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'vendor-react',
              priority: 60,
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
            },
            {
              name: 'vendor-redux',
              priority: 50,
              test: /[\\/]node_modules[\\/](@reduxjs[\\/]toolkit|react-redux|redux|redux-thunk|immer|reselect|use-sync-external-store|@standard-schema)[\\/]/,
            },
            {
              name: 'vendor-utils',
              priority: 40,
              test: /[\\/]node_modules[\\/](axios|clsx|tailwind-merge|sonner)[\\/]/,
            },
            {
              name: 'vendor-forms',
              priority: 30,
              test: /[\\/]node_modules[\\/](react-hook-form|@hookform[\\/]resolvers|zod)[\\/]/,
            },
            {
              name: 'vendor-framer',
              priority: 20,
              test: /[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/,
            },
            {
              name: 'vendor-charts',
              priority: 10,
              test: /[\\/]node_modules[\\/](recharts|recharts-scale|victory-vendor|react-smooth|react-transition-group|react-is|prop-types|lodash|d3-[^\\/]+)[\\/]/,
            },
          ],
        },
      },
    },
  },
})

import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import Icons from 'unplugin-icons/vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss(), Icons({ compiler: 'vue3' })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Vue and its router change far less often than the app, so they get a file of their own that
            // browsers keep cached across releases
            { name: 'vue', test: /node_modules[\\/](@vue|vue|vue-router)[\\/]/, priority: 20 },
            // Chart.js loads with the first chart, in one file that every page with a chart shares
            { name: 'chartjs', test: /node_modules[\\/](chart\.js|@kurkle)[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
});

// PROTOTYPE - NOT FOR PRODUCTION
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// base relativa: o build também abre dentro de um app (WebView) depois.
export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  build: { chunkSizeWarningLimit: 1500 },
});

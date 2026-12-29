import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative adresser gjør at samme bygg virker både på
// sveinsa.github.io/Laviso_hjemmeside/ og på laviso.no.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // forslag.html er et designforslag og kan slettes når designet er valgt
  build: { rollupOptions: { input: ['index.html', 'forslag.html'] } },
});

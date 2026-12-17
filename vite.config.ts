import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { DEV_CLIENT_PORT, DEV_SERVER_PORT } from './shared/config.ts';

const serverUrl = `http://localhost:${DEV_SERVER_PORT}`;

// Em desenvolvimento, o Vite serve o front-end na porta pública (a mesma usada
// em produção) e repassa a API e o Socket.IO para o servidor do jogo.
export default defineConfig({
  root: 'client',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../dist/client',
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: DEV_CLIENT_PORT,
    strictPort: true,
    proxy: {
      // xfwd: repassa o endereço real do aparelho, para o servidor saber quem é o computador local.
      '/api': { target: serverUrl, xfwd: true },
      '/socket.io': { target: serverUrl, ws: true, xfwd: true },
    },
  },
});

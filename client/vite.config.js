import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backend = 'http://127.0.0.1:3002';
const proxy = {
  '/api': { target: backend, rewrite: path => path.replace(/^\/api/, '') },
  '/socket.io': { target: backend, ws: true },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});

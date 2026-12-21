import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Send all /api calls to the backend, so cookies work without any CORS setup
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000' },
  },
});

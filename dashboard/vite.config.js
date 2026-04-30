import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api/feedback':     'http://localhost:3003',
      '/api/transactions': 'http://localhost:3002',
      '/auth':             'http://localhost:3001',
      '/admin':            'http://localhost:3001',
    },
  },
});

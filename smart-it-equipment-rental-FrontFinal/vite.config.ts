import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    // 🔥 Plugin custom pour ajouter les headers
    {
      name: 'custom-headers',
      configureServer(server) {
        server.middlewares.use((_req, res, next) => {
          res.setHeader('Cross-Origin-Embedder-Policy', 'unsafe-none');
          next();
        });
      },
    },
  ],

  server: {
    host: true,
    allowedHosts: true, // ✔ au lieu de 'all'
  },

  resolve: {
    alias: {
      '@': '/src',
    },
  },
});


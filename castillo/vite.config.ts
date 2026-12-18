import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { VitePWA } from 'vite-plugin-pwa';

// `npm run build`: la app normal, instalable (PWA), para publicar en Vercel.
// `npm run build:artifact`: todo en un solo HTML (dist/index.html), para compartir como archivo.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === 'artifact'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['favicon.png', 'apple-touch-icon.png'],
          manifest: {
            name: 'Castillo en Llamas',
            short_name: 'Castillo',
            description: 'Roles ocultos con la baraja española: el panel del Dios.',
            lang: 'es',
            start_url: '/',
            display: 'standalone',
            orientation: 'portrait',
            background_color: '#121014',
            theme_color: '#121014',
            icons: [
              { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          workbox: {
            // Las fuentes de Google también quedan guardadas para jugar sin internet
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
                handler: 'CacheFirst',
                options: { cacheName: 'fuentes', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
              },
            ],
          },
        }),
  ],
}));

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({mode}) => {
  const isGitHubPages =
    process.env.GITHUB_PAGES === 'true' ||
    process.env.VITE_BASE_PATH === '/Cryptid-Archives/';
  const base = isGitHubPages
    ? '/Cryptid-Archives/'
    : process.env.VITE_BASE_PATH || '/';

  // Normalize API origin for NetworkOnly runtime cache rule when configured
  const apiBaseRaw = (process.env.VITE_API_BASE_URL || '').trim();
  let apiOriginPattern: RegExp | null = null;
  if (apiBaseRaw) {
    try {
      const origin = new URL(apiBaseRaw).origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      apiOriginPattern = new RegExp(`^${origin}/`);
    } catch {
      apiOriginPattern = null;
    }
  }

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // public/ assets are already matched by globPatterns below; keep includeAssets
        // empty to prevent duplicate entries in the Workbox precache manifest.
        includeAssets: [],
        manifest: {
          id: base,
          name: 'Cryptid Archives: The Unexplained Files',
          short_name: 'CryptidArch',
          description:
            'Every legend leaves a trail. A cryptozoology research encyclopedia, historical archive, interactive global sightings map, and investigation platform.',
          theme_color: '#080B0A',
          background_color: '#080B0A',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: base,
          scope: base,
          categories: ['education', 'reference', 'books'],
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Keep initial precache lightweight (app shell + icons only);
          // 65 MB of cryptid plates are cached lazily on view below.
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/src/assets/images/**'],
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [/\/api\//, /\/offline\.html$/],
          runtimeCaching: [
            // Never cache backend APIs, AI responses, auth tokens, or Firestore data
            {
              urlPattern: ({url}) => url.pathname.includes('/api/'),
              handler: 'NetworkOnly',
            },
            ...(apiOriginPattern
              ? [
                  {
                    urlPattern: apiOriginPattern,
                    handler: 'NetworkOnly' as const,
                  },
                ]
              : []),
            {
              urlPattern:
                /^https:\/\/(firestore|identitytoolkit|securetoken|firebase|firebaseinstallations)\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/.*\.workers\.dev\/.*/i,
              handler: 'NetworkOnly',
            },
            // Cache Google Fonts for crisp offline typography
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            // Lazy cache viewed cryptid visual reconstructions for offline browsing
            {
              urlPattern: ({url}) =>
                url.origin === self.location.origin &&
                /\/src\/assets\/images\/.*\.(?:jpg|jpeg|png|webp)$/i.test(url.pathname),
              handler: 'CacheFirst',
              options: {
                cacheName: 'cryptid-plates-cache',
                expiration: {
                  maxEntries: 90,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
            // Light map tile caching for viewed regions
            {
              urlPattern: /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'map-tiles-cache',
                expiration: {
                  maxEntries: 120,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {statuses: [0, 200]},
              },
            },
          ],
        },
        devOptions: {
          enabled: mode === 'development' && !isGitHubPages,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so BASE_URL-prefixed URLs like
      // "src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds (including GitHub Pages subpaths). Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname ?? path.resolve();
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname ?? path.resolve(), '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

// Relative base so the built site works on any sub-path (for example GitHub Pages).
// The web manifest is made here so the dev server and the built site serve the same one.
const manifest = {
  name: 'Sunset Drive',
  short_name: 'Sunset Drive',
  description: 'A small 3D sunset road racing game: Sprint, Score run, GT Race, Drift, the Sunset Cup and the Daily challenge on five courses and five drift loops.',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'any',
  background_color: '#e2eef5',
  theme_color: '#4f8fd8',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

const manifestJson = () => JSON.stringify(manifest, null, 2);

function manifestPlugin() {
  return {
    name: 'sunset-drive-manifest',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.split('?')[0] === '/manifest.webmanifest') {
          res.setHeader('Content-Type', 'application/manifest+json');
          res.end(manifestJson());
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifestJson() });
    },
  };
}

export default {
  base: './',
  plugins: [manifestPlugin()],
};

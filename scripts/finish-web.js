// Runs after `expo export --platform web` to add what Expo doesn't: the
// home-screen icons, a web app manifest and service worker so phones offer
// "Install app" / "Add to Home Screen", the browser bar colour, and the
// slogan in the tab title.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const baseUrl = require('../app.json').expo.experiments?.baseUrl ?? '';
const scope = `${baseUrl}/`;

const SLOGAN = 'Compare every ride. Pay less, ride better.';
const THEME = '#16213e';

fs.copyFileSync(path.join(root, 'assets', 'apple-touch-icon.png'), path.join(dist, 'apple-touch-icon.png'));
fs.mkdirSync(path.join(dist, 'pwa'), { recursive: true });
for (const file of fs.readdirSync(path.join(root, 'assets', 'pwa'))) {
  fs.copyFileSync(path.join(root, 'assets', 'pwa', file), path.join(dist, 'pwa', file));
}

const manifest = {
  id: scope,
  name: 'Rideshare',
  short_name: 'Rideshare',
  description: `${SLOGAN} Uber, Lyft and taxi fares side by side.`,
  start_url: scope,
  scope,
  display: 'standalone',
  orientation: 'portrait',
  background_color: THEME,
  theme_color: THEME,
  icons: [
    { src: 'pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'pwa/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: 'pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// A small service worker: pages come from the network first (so updates show
// up straight away) and fall back to the cached copy when offline. Expo's
// hashed bundle files never change, so those are served from the cache.
const serviceWorker = `
const CACHE = 'rideshare-v1';
const SHELL = '${scope}';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
          return response;
        })
        .catch(() => caches.match(SHELL)),
    );
    return;
  }

  if (url.pathname.includes('/_expo/static/') || url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
`;
fs.writeFileSync(path.join(dist, 'sw.js'), serviceWorker.trimStart());

const indexFile = path.join(dist, 'index.html');
const tags = [
  `<link rel="manifest" href="${baseUrl}/manifest.webmanifest">`,
  `<link rel="apple-touch-icon" href="${baseUrl}/apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black">',
  '<meta name="apple-mobile-web-app-title" content="Rideshare">',
  `<meta name="theme-color" content="${THEME}">`,
  `<script>if('serviceWorker' in navigator){addEventListener('load',function(){navigator.serviceWorker.register('${baseUrl}/sw.js',{scope:'${scope}'})})}</script>`,
].join('');
const html = fs.readFileSync(indexFile, 'utf8');
if (!html.includes('rel="manifest"')) {
  fs.writeFileSync(
    indexFile,
    html
      .replace(/<title>[^<]*<\/title>/, `<title>Rideshare · ${SLOGAN}</title>`)
      .replace('</head>', `${tags}</head>`),
  );
}

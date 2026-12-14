// Runs after `expo export --platform web` to add what Expo doesn't: the
// iPhone home-screen icon, the browser bar colour, and the slogan in the tab title.
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const baseUrl = require('../app.json').expo.experiments?.baseUrl ?? '';

fs.copyFileSync(
  path.join(__dirname, '..', 'assets', 'apple-touch-icon.png'),
  path.join(dist, 'apple-touch-icon.png'),
);

const SLOGAN = 'Compare every ride. Pay less, ride better.';

const indexFile = path.join(dist, 'index.html');
const tags = [
  `<link rel="apple-touch-icon" href="${baseUrl}/apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-title" content="Rideshare">',
  '<meta name="theme-color" content="#16213e">',
].join('');
const html = fs.readFileSync(indexFile, 'utf8');
if (!html.includes('apple-touch-icon')) {
  fs.writeFileSync(
    indexFile,
    html
      .replace(/<title>[^<]*<\/title>/, `<title>Rideshare · ${SLOGAN}</title>`)
      .replace('</head>', `${tags}</head>`),
  );
}

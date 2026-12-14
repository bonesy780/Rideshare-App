// Runs after `expo export --platform web` to add what Expo doesn't: the
// iPhone home-screen icon and the browser bar colour.
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const baseUrl = require('../app.json').expo.experiments?.baseUrl ?? '';

fs.copyFileSync(
  path.join(__dirname, '..', 'assets', 'apple-touch-icon.png'),
  path.join(dist, 'apple-touch-icon.png'),
);

const indexFile = path.join(dist, 'index.html');
const tags = [
  `<link rel="apple-touch-icon" href="${baseUrl}/apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-title" content="Rideshare">',
  '<meta name="theme-color" content="#16213e">',
].join('');
const html = fs.readFileSync(indexFile, 'utf8');
if (!html.includes('apple-touch-icon')) {
  fs.writeFileSync(indexFile, html.replace('</head>', `${tags}</head>`));
}

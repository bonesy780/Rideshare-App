# App icon artwork

`make_icon_svgs.py` draws the icon (night city, road, cab and map pin) as SVG:
`icon.svg` for iPhone, the website and the splash screen, and the three
Android adaptive-icon layers. The PNGs in `assets/` were rendered from these
SVGs with Chromium at the sizes Expo expects (icon 1024, Android layers
512/432, favicon 48, iPhone home-screen icon 180).

`assets/pwa/` holds the website's install icons (192 and 512 px). The `icon-*` files are `icon.png` resized; the `maskable-*` files are the Android foreground drawn over the background, so phones can crop them to any shape. Regenerate them after changing the icon.

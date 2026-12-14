"""Writes the app icon artwork as SVG files: the full icon plus the Android
adaptive-icon layers. Run with the output folder as the only argument."""
import sys
from pathlib import Path

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)

DEFS = """
<defs>
  <radialGradient id="sky" cx="40%" cy="20%" r="95%">
    <stop offset="0" stop-color="#3b4f95"/>
    <stop offset="0.45" stop-color="#1b2850"/>
    <stop offset="1" stop-color="#0a1024"/>
  </radialGradient>
  <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#fff3c4" stop-opacity="0.55"/>
    <stop offset="1" stop-color="#fff3c4" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="pin" x1="0" y1="0" x2="0.4" y2="1">
    <stop offset="0" stop-color="#ff5cbc"/>
    <stop offset="1" stop-color="#b8106f"/>
  </linearGradient>
  <linearGradient id="cab" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffd84d"/>
    <stop offset="1" stop-color="#f5a800"/>
  </linearGradient>
  <linearGradient id="headBeam" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff6c8" stop-opacity="0.75"/>
    <stop offset="1" stop-color="#fff6c8" stop-opacity="0"/>
  </linearGradient>
</defs>
"""

STARS = "".join(
    f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ffffff" opacity="{o}"/>'
    for x, y, r, o in [
        (90, 90, 5, 0.9), (430, 80, 4, 0.7), (470, 190, 6, 0.85), (580, 60, 4, 0.6),
        (120, 330, 3, 0.6), (930, 90, 5, 0.8), (640, 230, 3, 0.5), (330, 330, 4, 0.5),
    ]
)

SKY = f"""
<rect width="1024" height="1024" fill="url(#sky)"/>
{STARS}
<circle cx="250" cy="210" r="170" fill="url(#moonGlow)"/>
<circle cx="250" cy="210" r="70" fill="#fff3c4"/>
"""

def skyline():
    blocks = [
        (0, 150, 90), (95, 230, 70), (170, 180, 110), (285, 300, 64), (352, 200, 96),
        (452, 250, 74), (530, 170, 120), (654, 280, 70), (728, 210, 96), (828, 160, 90), (922, 240, 102),
    ]
    base = 700
    parts = []
    for x, h, w in blocks:
        parts.append(f'<rect x="{x}" y="{base - h}" width="{w}" height="{h + 40}" rx="6" fill="#0c142c"/>')
        for i in range(0, h - 40, 46):
            for j in range(14, w - 24, 34):
                if (x + i + j) % 3 == 0:
                    parts.append(f'<rect x="{x + j}" y="{base - h + 22 + i}" width="16" height="14" rx="3" fill="#ffd96e" opacity="0.9"/>')
    return "".join(parts)

ROAD_PATH = "M -80 1010 C 220 900, 430 760, 640 650 S 900 520, 1120 470"
ROAD = f"""
<path d="{ROAD_PATH}" stroke="#262a35" stroke-width="210" fill="none" stroke-linecap="round"/>
<path d="{ROAD_PATH}" stroke="#3a3f4d" stroke-width="210" fill="none" opacity="0.35" stroke-dasharray="2 18"/>
<path d="{ROAD_PATH}" stroke="#ffd23f" stroke-width="16" fill="none" stroke-dasharray="58 44" stroke-linecap="round"/>
"""

# Map pin where the road is heading.
PIN = """
<g transform="translate(760 300)">
  <ellipse cx="0" cy="210" rx="70" ry="18" fill="#000" opacity="0.35"/>
  <path d="M0 210 C -40 150, -112 90, -112 0 A 112 112 0 1 1 112 0 C 112 90, 40 150, 0 210 Z" fill="url(#pin)"/>
  <circle cx="0" cy="-4" r="46" fill="#ffffff"/>
  <circle cx="0" cy="-4" r="20" fill="#e0218a"/>
</g>
"""

# A chunky cab driving up the road, tilted to follow it.
CAB = """
<g transform="translate(330 690) rotate(-24)">
  <path d="M 250 40 L 520 -20 L 520 120 L 250 90 Z" fill="url(#headBeam)"/>
  <g stroke="#ffe48a" stroke-width="12" stroke-linecap="round" opacity="0.8">
    <line x1="-250" y1="-10" x2="-170" y2="-10"/>
    <line x1="-280" y1="40" x2="-180" y2="40"/>
    <line x1="-240" y1="90" x2="-175" y2="90"/>
  </g>
  <ellipse cx="0" cy="150" rx="250" ry="26" fill="#000" opacity="0.35"/>
  <rect x="-46" y="-150" width="92" height="40" rx="10" fill="#fff4b8" stroke="#c98d00" stroke-width="6"/>
  <text x="0" y="-120" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="28" fill="#2a2100">TAXI</text>
  <path d="M -120 -40 Q -100 -112 -20 -112 L 70 -112 Q 130 -112 160 -40 Z" fill="url(#cab)"/>
  <path d="M -92 -46 Q -78 -96 -26 -96 L 10 -96 L 10 -46 Z" fill="#cfe8ff"/>
  <path d="M 30 -46 L 30 -96 L 66 -96 Q 112 -96 134 -46 Z" fill="#cfe8ff"/>
  <rect x="-215" y="-48" width="430" height="128" rx="44" fill="url(#cab)"/>
  <rect x="-215" y="8" width="430" height="18" fill="#2a2100" opacity="0.85"/>
  <g fill="#ffd84d">
    <rect x="-180" y="8" width="18" height="18"/><rect x="-144" y="8" width="18" height="18"/>
    <rect x="-108" y="8" width="18" height="18"/><rect x="-72" y="8" width="18" height="18"/>
    <rect x="-36" y="8" width="18" height="18"/><rect x="0" y="8" width="18" height="18"/>
    <rect x="36" y="8" width="18" height="18"/><rect x="72" y="8" width="18" height="18"/>
    <rect x="108" y="8" width="18" height="18"/><rect x="144" y="8" width="18" height="18"/>
  </g>
  <rect x="182" y="-30" width="30" height="22" rx="8" fill="#fff6c8"/>
  <rect x="-212" y="-28" width="16" height="22" rx="6" fill="#ff5a4f"/>
  <circle cx="-120" cy="84" r="54" fill="#1b1d24"/><circle cx="-120" cy="84" r="24" fill="#a5abb8"/>
  <circle cx="120" cy="84" r="54" fill="#1b1d24"/><circle cx="120" cy="84" r="24" fill="#a5abb8"/>
</g>
"""

def svg(body, transparent=False):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">{DEFS}{body}</svg>'

# Full icon: everything.
(out / "icon.svg").write_text(svg(SKY + skyline() + ROAD + PIN + CAB))
# Android background layer: scene without the stars of the show.
(out / "android-background.svg").write_text(svg(SKY + skyline() + ROAD))
# Android foreground layer: pin and cab shrunk into the middle safe zone.
(out / "android-foreground.svg").write_text(
    svg(f'<g transform="translate(512 512) scale(0.62) translate(-512 -512)">{PIN}{CAB}</g>')
)
# Android monochrome layer: white silhouette of the same shapes.
mono = (PIN + CAB).replace('url(#pin)', '#fff').replace('url(#cab)', '#fff')
(out / "android-monochrome.svg").write_text(
    svg(
        '<g transform="translate(512 512) scale(0.62) translate(-512 -512)">'
        '<g style="filter: brightness(0) invert(1)">' + mono + '</g></g>'
    )
)
print("wrote", sorted(p.name for p in out.iterdir()))

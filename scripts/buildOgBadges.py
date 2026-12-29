#!/usr/bin/env python3
"""Builds the raster badge assets the OG card needs:
  functions/_assets/badge-switch.png
  functions/_assets/badge-playstation.png
  functions/_assets/deck-verified.png
  functions/_assets/deck-playable.png
  functions/_assets/deck-unsupported.png
  functions/_assets/deck-unknown.png

The site draws the Switch and PlayStation marks out of the 70px WebP sprite
src/platform-icons18.webp (Cards.css: `.nbadges` / `.pbadges`), which Pillow can
decode but Node cannot, so the sprite crops live here. The Steam mark is an
iconify SVG path and is rendered by scripts/buildOgSteamBadge.js instead.

Run after changing the sprite or the Steam Deck icons:

    python scripts/buildOgBadges.py
    node scripts/buildOgAssets.js
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "functions" / "_assets"
SPRITE = ROOT / "src" / "platform-icons18.webp"
DECK = ROOT / "src" / "images" / "steamDeck"

# The card draws these at 55/57/40px; rendering at 4x (like switch2-logo.png)
# keeps satori downscaling instead of blurring them up.
SCALE = 4
SWITCH_DRAW = 55
PLAYSTATION_DRAW = 57
DECK_DRAW = 40

# Source crops in sprite pixels, derived from the CSS:
#   Switch  `.nbadges.nintendo`        background-size:30px, position:0 -510px
#           sprite is 70px wide -> css factor 30/70, crop y = 510/factor .. +30px
#   PS      `.pbadges.playstation1`    background-size:35px, position:-3px -298px
#           factor 35/70, crop x = 3/factor, y = 298/factor, 31px box
SWITCH_CROP = (0, 1190, 70, 1260)
PLAYSTATION_CROP = (6, 596, 68, 658)

SWITCH_COLOUR = (230, 0, 18, 255)  # #E60012, .nbadges.nintendo
PLAYSTATION_COLOUR = (0, 0, 255, 255)  # `blue`, .pbadges.playstation1
DECK_BACKDROP = (18, 24, 32, 255)  # #121820, .steam-deck-icon background


def compose_badge(sprite, crop, colour, out_path, draw_size):
    source = sprite.crop(crop)
    size = draw_size * SCALE
    badge = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(badge).ellipse((0, 0, size - 1, size - 1), fill=colour)
    glyph = source.resize((size, size), Image.LANCZOS)
    # The sprite marks are white; keep their alpha so antialiased edges survive.
    alpha = glyph.getchannel("A")
    white = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    white.putalpha(alpha)
    badge.alpha_composite(white)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    badge.save(out_path)
    print(f"{out_path.relative_to(ROOT)}: {size}x{size} from sprite {crop}")


def compose_deck(icon, out_path):
    size = DECK_DRAW * SCALE
    badge = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(badge).ellipse((0, 0, size - 1, size - 1), fill=DECK_BACKDROP)
    badge.alpha_composite(icon.resize((size, size), Image.LANCZOS))
    badge.save(out_path)
    print(f"{out_path.relative_to(ROOT)}: {size}x{size}")


def build():
    sprite = Image.open(SPRITE).convert("RGBA")
    compose_badge(sprite, SWITCH_CROP, SWITCH_COLOUR, ASSETS / "badge-switch.png", SWITCH_DRAW)
    compose_badge(
        sprite, PLAYSTATION_CROP, PLAYSTATION_COLOUR, ASSETS / "badge-playstation.png", PLAYSTATION_DRAW
    )
    for status in ("verified", "playable", "unsupported", "unknown"):
        compose_deck(Image.open(DECK / f"{status}.png").convert("RGBA"), ASSETS / f"deck-{status}.png")


if __name__ == "__main__":
    build()

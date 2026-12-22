# clean-logos.py: makes the held brand and store logos fill their tiles.
#
# Many sources come with wide empty margins (the logo is then drawn tiny), in a
# light grey box, or with the grey-and-white squares that stand for "no
# background" painted into the picture. This trims the margins and turns the
# box or the squares white; the logo itself is left as it is.
#
#   python scripts/clean-logos.py            shows what would change
#   python scripts/clean-logos.py --write    rewrites those files in place
#
# Needs Pillow and numpy. Run it after adding logos, before
# build-identity-assets.mjs.

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WORTH_IT = 1.08  # a file is rewritten when its logo grows at least this much
MARGIN = 0.015   # kept around the logo, as a share of its longer side


def paper(rgb, alpha):
    """The light grey ground a logo was saved on: its darkest shade, or None when
    the ground is white, clear or coloured (a coloured box is the logo)."""
    if alpha.min() < 200:
        return None
    n = 4
    rim = np.concatenate([
        rgb[:n].reshape(-1, 3), rgb[-n:].reshape(-1, 3),
        rgb[:, :n].reshape(-1, 3), rgb[:, -n:].reshape(-1, 3),
    ])
    light = (rim.max(-1) - rim.min(-1) < 12) & (rim.mean(-1) > 222)
    if light.mean() < 0.8:
        return None
    lum = rim[light].mean(-1)
    # Squares or a box, not the few soft pixels of a logo that touches the rim.
    return float(np.percentile(lum, 4)) if (lum < 251).mean() > 0.25 else None


def clean(image, tile=None):
    """-> (the cleaned picture, how much larger its logo is drawn in a square)"""
    px = np.asarray(image.convert('RGBA')).astype(np.int32)
    rgb, alpha = px[..., :3].copy(), px[..., 3].copy()
    shade = paper(rgb, alpha)
    whitened = False
    if shade is not None:
        lum = rgb.mean(-1)
        flat = rgb.max(-1) - rgb.min(-1) < 14
        ground = flat & (lum >= shade - 9)
        rgb[ground] = 255
        # The soft edge between the ground and the logo, lifted along with it.
        soft = flat & ~ground & (lum >= shade - 40)
        lift = 1 + (255 / shade - 1) * (lum - (shade - 40)) / 31
        rgb[soft] = np.clip(rgb[soft] * lift[soft][:, None], 0, 255)
        whitened = True

    if tile:
        seen = alpha > 24
    else:
        over = (rgb * alpha[..., None] + 255 * (255 - alpha[..., None])) / 255
        seen = 255 - over.min(-1) > 20
    h, w = seen.shape
    rows = np.where(seen.sum(1) >= 2)[0]
    cols = np.where(seen.sum(0) >= 2)[0]
    if not len(rows) or not len(cols):
        return image, 1.0
    top, bottom, left, right = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    pad = max(1, round(max(bottom - top, right - left) * MARGIN))
    top, left = max(0, top - pad), max(0, left - pad)
    bottom, right = min(h, bottom + pad), min(w, right + pad)
    grows = max(w, h) / max(right - left, bottom - top)
    out = np.dstack([rgb, alpha]).astype(np.uint8)[top:bottom, left:right]
    if whitened:
        grows = max(grows, WORTH_IT)
    return Image.fromarray(out, 'RGBA'), float(grows)


def main():
    write = '--write' in sys.argv
    manifest = json.loads((ROOT / 'data/identity-assets.json').read_text(encoding='utf-8'))
    tiles = {}
    for asset in [*manifest['stores'].values(), *manifest['brands'].values()]:
        if asset['file'].endswith('.webp'):
            tiles[asset['file']] = asset.get('background')
    changed = 0
    for name, tile in sorted(tiles.items()):
        path = ROOT / name
        with Image.open(path) as image:
            image.load()
            cleaned, grows = clean(image, tile)
        if grows < WORTH_IT:
            continue
        changed += 1
        print(f'{grows:.2f}x  {name}  {image.size} -> {cleaned.size}')
        if write:
            see_through = np.asarray(cleaned)[..., 3].min() < 255
            (cleaned if see_through else cleaned.convert('RGB')).save(path, 'WEBP', quality=90)
    print(f'{changed} of {len(tiles)} logos', 'rewritten' if write else 'would change')


if __name__ == '__main__':
    main()

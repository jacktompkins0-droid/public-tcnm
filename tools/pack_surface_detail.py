#!/usr/bin/env python3
"""Packs the surface-detail strip used by src/gfx/surface.js.

usage: python3 tools/pack_surface_detail.py <folder with Poly Haven 1k jpgs> assets/textures/surface/detail.jpg

Each layer is 512 x 512: red, green = the normal map's x, y; blue = a variation map
(roughness for metal and paint, brightness of the photo for wood and stone), stretched
so its mean is mid grey. The four layers are stacked top to bottom in one JPEG (4:4:4,
so the normal's two channels are not smeared). Source maps are CC0 from polyhaven.com:
<name>_nor_gl.jpg, <name>_Rough.jpg, <name>_Diffuse.jpg at 1k.
"""
import sys, os
from PIL import Image, ImageStat

SIZE = 512
LAYERS = [                       # (asset, variation map, contrast)
    ('rusty_metal_02', 'Rough', 1.0),      # 0 iron and steel: fine pitting
    ('white_plaster_02', 'Rough', 1.6),    # 1 paint: orange peel
    ('rough_wood', 'Diffuse', 1.3),        # 2 wood: grain
    ('granular_concrete', 'Diffuse', 1.6), # 3 stone, concrete, brick, plaster: grit
]

def main(src, out):
    strip = Image.new('RGB', (SIZE, SIZE * len(LAYERS)))
    for i, (name, var, k) in enumerate(LAYERS):
        n = Image.open(os.path.join(src, f'{name}_nor_gl.jpg')).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        v = Image.open(os.path.join(src, f'{name}_{var}.jpg')).convert('L').resize((SIZE, SIZE), Image.LANCZOS)
        mean = ImageStat.Stat(v).mean[0]
        v = v.point(lambda p: max(0, min(255, round(128 + (p - mean) * k * 2.0))))
        r, g, _ = n.split()
        strip.paste(Image.merge('RGB', (r, g, v)), (0, i * SIZE))
    strip.save(out, quality=80, subsampling=0, optimize=True)
    print(out, os.path.getsize(out), 'bytes')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

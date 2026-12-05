# dev/ny/sheet.py <dir> <out.jpg> name1 name2 ...  : a 2-column contact sheet of <dir>/<name>.png, each labelled.
# (For looking at many test pictures at once. Needs Pillow.)
import sys, os
from PIL import Image, ImageDraw
d, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
cols, W = 2, 720
ims = []
for n in names:
    im = Image.open(os.path.join(d, n + '.png')).convert('RGB')
    im = im.resize((W, int(im.height * W / im.width)), Image.LANCZOS)
    dr = ImageDraw.Draw(im)
    dr.rectangle([0, 0, 8 + 7 * len(n), 16], fill=(0, 0, 0)); dr.text((4, 2), n, fill=(255, 255, 0))
    ims.append(im)
H = ims[0].height
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows), (30, 30, 30))
for i, im in enumerate(ims):
    sheet.paste(im, ((i % cols) * W, (i // cols) * H))
sheet.save(os.path.join(d, out), quality=88)
print(os.path.join(d, out))

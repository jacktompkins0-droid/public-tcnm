# dev/ny/keep.py <src-dir> <tag> name1 name2 ...
# Copies test pictures to the owner's progress folder as NN-<name>-<tag>.png (NN counts up, so they sort in time order)
# and a smaller JPEG to docs/img/new-york/<name>-<tag>.jpg.
import sys, os, re, shutil
from PIL import Image
src, tag, names = sys.argv[1], sys.argv[2], sys.argv[3:]
here = os.path.dirname(os.path.abspath(__file__))
repo = os.path.abspath(os.path.join(here, '..', '..'))
prog = '/Users/michaeltompkins/Developer/tcnm-railway/progress-pics/new-york'
docs = os.path.join(repo, 'docs', 'img', 'new-york')
os.makedirs(prog, exist_ok=True); os.makedirs(docs, exist_ok=True)
n = max([int(m.group(1)) for f in os.listdir(prog) for m in [re.match(r'(\d+)-', f)] if m] + [0])
for name in names:
    n += 1
    f = os.path.join(src, name + '.png')
    out = '%02d-%s-%s.png' % (n, name, tag)
    shutil.copyfile(f, os.path.join(prog, out))
    im = Image.open(f).convert('RGB'); im = im.resize((1080, int(im.height * 1080 / im.width)), Image.LANCZOS)
    im.save(os.path.join(docs, '%s-%s.jpg' % (name, tag)), quality=80)
    print(out)

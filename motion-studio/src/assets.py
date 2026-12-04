"""Reconstitue les illustrations WebP à partir des sources Déclic Party."""
import base64, io, re, sys
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[2]
target = root / 'motion-studio/site/media'
target.mkdir(parents=True, exist_ok=True)
reference = Path(sys.argv[1]).read_text() if len(sys.argv) > 1 else ''
images = {k: Image.open(io.BytesIO(base64.b64decode(v))) for k,v in re.findall(
    r'data-world="(\w+)"\]\{--world-image:url\(data:image/webp;base64,([^)]*)', reference)}
for sheet, keys in [('jeux-plateaux', ['blind','disco','chrono','cinema']),
                    ('grand-soir-univers', ['duel','vinyl','arena','chain'])]:
    source = Image.open(root / f'public/{sheet}.webp')
    w,h = source.size
    for i,k in enumerate(keys):
        x,y = i%2,i//2
        if k not in images:
            images[k] = source.crop((x*w//2,y*h//2,(x+1)*w//2,(y+1)*h//2))
for k, source in [('pulse','une-seconde-plateau'),('tyrolien','tyrolien-plateau'),('grand','grand-soir-salon')]:
    if k not in images:
        images[k] = Image.open(root / f'public/{source}.webp')
for k,image in images.items():
    ImageOps.fit(image.convert('RGB'),(960,540)).save(target / f'{k}.webp', quality=81, method=6)

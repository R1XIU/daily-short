"""The look numbers of some stills, computed exactly as reverse-video's measure.py does (64 px wide, Rec.709 luma,
3rd/97th percentiles, HSV saturation), so a grade trim can be tried on stills before a full render.

python -I scripts/local/look_check.py <folder of PNGs or JPGs> [--each]
"""
import sys
from pathlib import Path
import cv2
import numpy as np

d = Path(sys.argv[1])
rows = []
for p in sorted(list(d.glob('*.png')) + list(d.glob('*.jpg'))):
    im = cv2.imread(str(p))
    sm = cv2.resize(im, (64, max(2, int(64 * im.shape[0] / im.shape[1]))), interpolation=cv2.INTER_AREA)
    rgb = sm[..., ::-1].astype(np.float32)
    y = rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722
    hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV)
    r = dict(name=p.name, luma=y.mean() / 255, black=np.percentile(y, 3) / 255, white=np.percentile(y, 97) / 255, sat=hsv[..., 1].mean() / 255)
    rows.append(r)
    if '--each' in sys.argv:
        print(f"{r['name']:>14} brightness {r['luma']:.3f} black {r['black']:.3f} white {r['white']:.3f} sat {r['sat']:.3f}")
print(f"{len(rows)} frames: brightness {np.mean([r['luma'] for r in rows]):.3f}, black {np.median([r['black'] for r in rows]):.3f}, "
      f"white {np.median([r['white'] for r in rows]):.3f}, saturation {np.median([r['sat'] for r in rows]):.3f}")

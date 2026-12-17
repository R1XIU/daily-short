"""Score frame changes the way reverse-video's measure.py does, to test a fix without a full render and measure.

  python cutcheck.py <video.mp4> <first frame> <last frame>     frames of a rendered video
  python cutcheck.py <folder of fNNNN.png stills>                consecutive stills (scripts/stills.mjs)

measure.py (pass1 and detect_cuts): every frame at 160 px wide; D = mean grey difference, HD = half the L1 distance of
a 512-bin RGB histogram (3 bits a channel), s = 2D + HD. A cut is a local peak of s with either s >= 0.5 and HD >= 0.25
("hard"), or s > 3.5 x the median of s over +-12 frames + 0.03 with D > 0.02 ("rel"). Run it with the reverse-video
venv python (cv2, numpy).
"""
import sys, pathlib
import numpy as np
import cv2


def frames_from_video(path, a, b):
    cap = cv2.VideoCapture(path)
    cap.set(cv2.CAP_PROP_POS_FRAMES, a)
    out = []
    for f in range(a, b + 1):
        ok, im = cap.read()
        if not ok:
            break
        out.append((f, cv2.cvtColor(im, cv2.COLOR_BGR2RGB)))
    return out


def frames_from_dir(d):
    out = []
    for p in sorted(pathlib.Path(d).glob('f*.png')):
        im = cv2.imread(str(p))
        out.append((int(p.stem[1:]), cv2.cvtColor(im, cv2.COLOR_BGR2RGB)))
    return out


def main():
    if len(sys.argv) == 4:
        fr = frames_from_video(sys.argv[1], int(sys.argv[2]), int(sys.argv[3]))
    else:
        fr = frames_from_dir(sys.argv[1])
    rows = []
    prev = prevh = None
    for f, im in fr:
        h1 = int(round(160 * im.shape[0] / im.shape[1] / 2)) * 2
        sm = cv2.resize(im, (160, h1), interpolation=cv2.INTER_AREA)
        g = (sm[..., 0] * 0.2126 + sm[..., 1] * 0.7152 + sm[..., 2] * 0.0722).astype(np.uint8).astype(np.int16)
        q = (sm >> 5).astype(np.int32)
        h = np.bincount((q[..., 0] * 64 + q[..., 1] * 8 + q[..., 2]).ravel(), minlength=512).astype(np.float32)
        h /= h.sum()
        if prev is not None:
            d = float(np.abs(g - prev).mean() / 255)
            hd = float(0.5 * np.abs(h - prevh).sum())
            rows.append((f, d, hd, 2 * d + hd))
        prev, prevh = g, h
    s = np.array([r[3] for r in rows])
    flagged = 0
    for i, (f, d, hd, sc) in enumerate(rows):
        lo, hi = max(0, i - 12), min(len(rows), i + 13)
        base = float(np.median(s[lo:hi]))
        hard = sc >= 0.5 and hd >= 0.25
        rel = sc > 3.5 * base + 0.03 and d > 0.02
        peak = sc >= s[max(0, i - 2):min(len(rows), i + 3)].max()
        mark = ''
        if (hard or rel) and sc >= 0.06 and peak:
            mark = '  <- CUT (' + ('hard' if hard else 'rel') + ')'
            flagged += 1
        print(f'{f:5d} {f / 30:7.3f}  D {d:.3f}  HD {hd:.3f}  s {sc:.3f}  base {base:.3f}{mark}')
    print(f'{flagged} cut(s) flagged' + ('' if len(rows) >= 25 else ' (fewer than 25 frames: the median is rough)'))


main()

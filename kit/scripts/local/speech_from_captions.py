"""Words a minute and talk share without Whisper (its model can't be downloaded in this environment).
Words: the one-word caption track that reverse-video's OCR read (onscreen_text.txt), de-duplicated.
Talking: the Demucs voice stem that measure.py wrote (cache/stems/.../vocals.wav), 20 ms RMS frames.
Usage: python -I speech_from_captions.py <work folder> [...]"""
import json, re, subprocess, sys, pathlib
import numpy as np

def caps(wd):
    out = []
    for line in (wd / 'onscreen_text.txt').read_text().splitlines():
        m = re.match(r'\[(\d+):(\d+\.\d)-(\d+):(\d+\.\d)\] caption\s+y (\d+)% h ([\d.]+)%\s+(.*)$', line)
        if not m:
            continue
        a = int(m[1]) * 60 + float(m[2]); b = int(m[3]) * 60 + float(m[4])
        out.append((a, b, m[7].strip()))
    return out

def key(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())

JUNK = re.compile(r'(\d|[A-Z]{4,}|[^A-Za-z0-9\'’.,!?:;\-])')
LETTERS_PER_WORD = 4.28  # calibrated on spike 0-25.2 s: 87 words read off the captions by hand, 372 letters

def clean(t):
    return ' '.join(w for w in t.split() if not JUNK.search(w))

def words(cs):
    """one entry per caption shown. OCR reads each caption several times, sometimes two at once or with junk from
    in-world signs: drop junk tokens, merge a read into the one before when the letters overlap (substring or
    similar), then count words from letters (OCR drops spaces: 'theworst')"""
    import difflib
    seq = []
    for a, b, t in cs:
        t = clean(t)
        k = key(t)
        if not k:
            continue
        if seq and a - seq[-1][1] <= 0.35:
            pk = seq[-1][3]
            if k == pk or k in pk or pk in k or difflib.SequenceMatcher(None, k, pk).ratio() >= 0.75:
                seq[-1][1] = max(seq[-1][1], b)
                if len(k) > len(pk):
                    seq[-1][2], seq[-1][3] = t, k
                continue
        seq.append([a, b, t, k])
    letters = sum(len(re.sub(r'[^a-z]', '', x[3])) for x in seq)
    return seq, round(letters / LETTERS_PER_WORD)

def talk(wd):
    st = list((wd / 'cache' / 'stems').rglob('vocals.wav'))
    if not st:
        return None
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(st[0]), '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    hop = 320  # 20 ms
    n = len(x) // hop
    rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(rms)
    ref = np.percentile(db, 95)
    on = db > ref - 30
    # fill gaps under 120 ms (consonant dips), drop blips under 80 ms
    on2 = on.copy()
    i = 0
    while i < n:
        if not on2[i]:
            j = i
            while j < n and not on2[j]:
                j += 1
            if 0 < i and j < n and (j - i) * 0.02 < 0.12:
                on2[i:j] = True
            i = j
        else:
            i += 1
    idx = np.where(on2)[0]
    first, last = idx[0] * 0.02, (idx[-1] + 1) * 0.02
    span = on2[idx[0]: idx[-1] + 1]
    pauses = []
    i = 0
    while i < len(span):
        if not span[i]:
            j = i
            while j < len(span) and not span[j]:
                j += 1
            pauses.append((j - i) * 0.02)
            i = j
        else:
            i += 1
    return dict(first=first, last=last, talking=float(span.mean()), pauses_over_025=sum(p >= 0.25 for p in pauses),
                longest_pause=max(pauses) if pauses else 0.0)

for arg in sys.argv[1:]:
    wd = pathlib.Path(arg)
    cs = caps(wd)
    seq, n = words(cs)
    tk = talk(wd)
    dur = float(json.loads((wd / 'meta.json').read_text()).get('duration') or 0) or None
    span = (tk['last'] - tk['first']) if tk else None
    res = dict(video=wd.name, captions_shown=len(seq), words_est=n, first_caption=seq[0][0] if seq else None,
               last_caption_end=seq[-1][1] if seq else None, last_caption=seq[-1][2] if seq else None)
    if tk:
        res.update(voice_first=round(tk['first'], 2), voice_last=round(tk['last'], 2), talking_share=round(tk['talking'], 3),
                   pauses_over_025s=tk['pauses_over_025'], longest_pause=round(tk['longest_pause'], 2),
                   wpm_overall=round(n / span * 60, 1), wpm_while_talking=round(n / (span * tk['talking']) * 60, 1))
    print(json.dumps(res))
    (wd / 'speech_est.json').write_text(json.dumps(res, indent=1))

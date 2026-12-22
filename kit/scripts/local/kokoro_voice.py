"""The natural narrator: Kokoro-82M (Apache 2.0, local, free), from its GitHub release (setup.sh fetches it).

The user asked for it on 2026-12-22: Piper's take sounded unnatural. What made it so was also how it was cut: every
sentence spoken alone, commas squeezed to 0.16 s, 0.12 s between sentences. Here whole passages are spoken in one
breath. The user picked am_liam from thirteen samples the same day; the defaults are that sample's settings.

/opt/kokoro/bin/python -I scripts/local/kokoro_voice.py --film <name> [--voice am_liam] [--speed 0.95] [--out dir]
Writes public/<film>/voice.wav and src/films/<film>/words.json (each word's time from the model's own phoneme
durations: setup.sh adds that output to the model, kokoro-v1.0-timed.onnx).
A blank line in script.txt starts a new passage; without any, passages are three sentences long.
"""
import argparse, json, re, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser()
ap.add_argument('--film', required=True)
ap.add_argument('--voice', default='am_liam')
ap.add_argument('--speed', type=float, default=0.95)
ap.add_argument('--gap', type=float, default=0.2)  # silence between passages, seconds
ap.add_argument('--pause', type=float, default=0.14)  # after a sentence inside a passage
ap.add_argument('--clause', type=float, default=0.05)  # after a comma
ap.add_argument('--out', default=None)
a = ap.parse_args()
out = Path(a.out) if a.out else ROOT / 'public' / a.film
out.mkdir(parents=True, exist_ok=True)
text = (ROOT / 'src' / 'films' / a.film / 'script.txt').read_text().strip()
if '\n\n' in text:
    passages = [' '.join(p.split()) for p in text.split('\n\n')]
else:
    s = [x.strip() for x in re.findall(r'[^.?!]+[.?!]', text)]
    passages = [' '.join(s[i:i + 3]) for i in range(0, len(s), 3)]

so = ort.SessionOptions()
so.intra_op_num_threads = 1
sess = ort.InferenceSession('/opt/kokoro/kokoro-v1.0-timed.onnx', so, providers=['CPUExecutionProvider'])
k = Kokoro.from_session(sess, '/opt/kokoro/voices-v1.0.bin')


MARKS = set(',.;:!?—…"“”() ')
bare = lambda x: re.sub(r'[ˈˌːʲ]', '', x)


def pair(gl, tl):
    """espeak says some words as one group ("of the": ʌvðɪ) or one word as two ("thirty-eight"): pair groups with
    words by phoneme counts. Returns (first group, last group + 1, first word, last word + 1) runs."""
    n, m, INF = len(gl), len(tl), 1e9
    dp = [[INF] * (m + 1) for _ in range(n + 1)]
    back = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0
    for i in range(n + 1):
        for j in range(m + 1):
            if dp[i][j] >= INF:
                continue
            for x, y in [(1, 1), (1, 2), (1, 3), (2, 1), (3, 1)]:
                if i + x <= n and j + y <= m:
                    c = dp[i][j] + abs(sum(gl[i:i + x]) - sum(tl[j:j + y])) + (x + y - 2) * 0.5
                    if c < dp[i + x][j + y]:
                        dp[i + x][j + y], back[i + x][j + y] = c, (i, j)
    out, i, j = [], n, m
    while (i, j) != (0, 0):
        pi, pj = back[i][j]
        out.append((pi, i, pj, j))
        i, j = pi, pj
    return out[::-1]


def say(p):
    """The passage's sound, its rate and [word, start, end] for every word."""
    y, sr, tm = k.create_timed(p, voice=a.voice, speed=a.speed, lang='en-us', trim=True, sentence_pause=a.pause, clause_pause=a.clause)
    groups, cur = [], None
    for x in tm:
        if x.phoneme in MARKS:
            cur = None
        elif cur is None:
            cur = [x.phoneme, x.start, x.end]
            groups.append(cur)
        else:
            cur[0] += x.phoneme
            cur[2] = x.end
    toks = p.split()
    tl = [max(1, len(bare(''.join(c for c in k.tokenizer.phonemize(t, 'en-us') if c not in MARKS)))) for t in toks]
    words = []
    for g0, g1, w0, w1 in pair([len(bare(g[0])) for g in groups], tl):
        s0, e0 = groups[g0][1], groups[g1 - 1][2]
        for j in range(w0, w1):
            d = (e0 - s0) * tl[j] / sum(tl[w0:w1])
            before = (e0 - s0) * sum(tl[w0:j]) / sum(tl[w0:w1])
            words.append([toks[j], s0 + before, s0 + before + d])
    assert len(words) == len(toks)
    on = np.where(np.abs(y) > 0.01 * np.abs(y).max())[0]
    c0 = max(0, on[0] - int(0.02 * sr))
    y = y[c0:on[-1] + int(0.06 * sr)].copy()
    f = int(0.008 * sr)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    return y, sr, [[w, max(0, s - c0 / sr), min(len(y) / sr, e - c0 / sr)] for w, s, e in words]


with ThreadPoolExecutor(4) as ex:
    parts = list(ex.map(say, passages))
sr = parts[0][1]
seq, words, t = [np.zeros(int(0.05 * sr))], [], int(0.05 * sr)
for i, (y, _, ws) in enumerate(parts):
    for w, s, e in ws:
        m = re.match(r"^(.*?)([.,!?;:]*)$", w)
        words.append({'w': m.group(1), 's': round(t / sr + s, 3), 'e': round(t / sr + e, 3), 'p': m.group(2)})
    gap = np.zeros(int((a.gap if i + 1 < len(parts) else 0.6) * sr))
    seq += [y, gap]
    t += len(y) + len(gap)
y = np.concatenate(seq)
y = y / np.abs(y).max() * 0.89
with wave.open(str(out / 'voice.wav'), 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
    o.writeframes((y * 32767).astype(np.int16).tobytes())
wp = out / 'words.json' if a.out else ROOT / 'src' / 'films' / a.film / 'words.json'
wp.write_text(json.dumps(words, indent=1))
span = words[-1]['e'] - words[0]['s']
gaps = sorted(((round(q['s'] - p['e'], 2), p['w']) for p, q in zip(words, words[1:])), reverse=True)[:4]
print(f'{a.voice} speed {a.speed}: {len(passages)} passages, {len(words)} words, last ends {words[-1]["e"]:.2f} s, '
      f'{len(words) / span * 60:.0f} words a minute, longest pauses {gaps}')

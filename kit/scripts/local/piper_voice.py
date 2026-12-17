"""A better guide voice, still local and free: Piper (a neural voice) with every word's timing from its own alignments.

Like guide_voice.py (Festival), it speaks the script sentence by sentence, trims each sentence to its speech and joins
them with a short gap (the reference's narrator never pauses for a quarter of a second, STYLE.md). Piper 1.9 can patch
a voice in memory so it reports how many samples each phoneme took; espeak's phonemes have a space between words, so
each word's start and end come from the take itself.

It is still a GUIDE: the user's own recording (scripts/words.py) or ElevenLabs replaces it, and the film follows
because every time comes from W.

Setup (once, outside the project): a venv with `pip install piper-tts onnx`, and a voice from Piper's GitHub release
(v0.0.2: voice-en-us-ryan-high.tar.gz, a US man; voice-en-us-lessac-medium.tar.gz, a US woman).

<venv>/bin/python -I scripts/local/piper_voice.py --film brain --model <voice.onnx> [--length 0.86] [--gap 0.1]
Writes public/<film>/voice_orig.wav (the take as made), public/<film>/voice.wav, src/films/<film>/words.json.
"""
import argparse, json, re, subprocess, wave

import numpy as np
from pathlib import Path

from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser()
ap.add_argument('--film', required=True)
ap.add_argument('--model', required=True)
ap.add_argument('--length', type=float, default=0.86)  # Piper's length_scale: under 1 is faster
ap.add_argument('--gap', type=float, default=0.10)  # between sentences, seconds
ap.add_argument('--out', default=None)  # a folder for a trial take instead of the film's files
a = ap.parse_args()

film = ROOT / 'src' / 'films' / a.film
pub = Path(a.out) if a.out else ROOT / 'public' / a.film
words_p = (Path(a.out) / 'words.json') if a.out else film / 'words.json'
pub.mkdir(parents=True, exist_ok=True)
text = (film / 'script.txt').read_text().strip()
sentences = [s.strip() for s in re.findall(r'[^.?!]+[.?!]', text)]

voice = PiperVoice.load(a.model, config_path=a.model + '.json', include_alignments=True)
syn = SynthesisConfig(length_scale=a.length)
PUNCT = set(',.;:!?¡¿—…"«»“”()')


def letters(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def take(sentence):
    """The sentence's audio (int16 bytes), its rate, and each word's (start, end) in seconds from espeak's groups."""
    pcm, rate, al = b'', None, []
    for c in voice.synthesize(sentence, syn_config=syn, include_alignments=True):
        rate = c.sample_rate
        if c.phoneme_alignments is None:
            raise SystemExit('this voice gave no alignments (pip install onnx in the venv?)')
        pcm += c.audio_int16_bytes
        al += [(x.phoneme, int(x.num_samples)) for x in c.phoneme_alignments]
    groups, cur, t = [], None, 0
    for ph, n in al:
        if ph in (' ', '^', '$', '_') or ph in PUNCT:
            if cur is not None:
                groups.append(cur)
                cur = None
        else:
            if cur is None:
                cur = [t, t + n]
            cur[1] = t + n
        t += n
    if cur is not None:
        groups.append(cur)
    return pcm, rate, [(s / rate, e / rate) for s, e in groups]


def phon(x):
    """espeak's phonemes for some text, without stress marks: their count stands for how long it is said."""
    return re.sub(r'[ˈˌʲ\s]', '', ''.join(''.join(p) for p in voice.phonemize(x)).strip(''.join(PUNCT)))


def match(sentence, toks, spans):
    """espeak said some words as one group ("of the": ʌvðɪ) or one word as two: pair groups with words by phoneme
    counts (the sentence's groups against each word said alone), then share a merged group by those counts."""
    full = ''.join(''.join(p) for p in voice.phonemize(sentence))
    gl = [len(re.sub(r'[ˈˌʲ]', '', g.strip(''.join(PUNCT)))) for g in full.split() if g.strip(''.join(PUNCT))]
    if len(gl) != len(spans):
        raise SystemExit(f'{len(gl)} phoneme groups but {len(spans)} timed groups in "{sentence}"')
    tl = [max(1, len(phon(t))) for t in toks]
    n, m = len(gl), len(tl)
    INF = 1e9
    # dp[i][j]: best cost of the first i groups taking the first j words; a group takes one or more words, or one
    # word takes several groups
    dp = [[INF] * (m + 1) for _ in range(n + 1)]
    back = [[None] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0
    for i in range(n + 1):
        for j in range(m + 1):
            if dp[i][j] >= INF:
                continue
            for k in range(1, 4):  # group i takes k words
                if i < n and j + k <= m:
                    c = dp[i][j] + abs(gl[i] - sum(tl[j:j + k])) + (k - 1) * 0.5
                    if c < dp[i + 1][j + k]:
                        dp[i + 1][j + k], back[i + 1][j + k] = c, (i, j)
            for k in range(2, 4):  # word j takes k groups
                if j < m and i + k <= n:
                    c = dp[i][j] + abs(sum(gl[i:i + k]) - tl[j]) + (k - 1) * 0.5
                    if c < dp[i + k][j + 1]:
                        dp[i + k][j + 1], back[i + k][j + 1] = c, (i, j)
    if dp[n][m] >= INF:
        raise SystemExit(f'could not pair groups with words in "{sentence}"')
    pairs, i, j = [], n, m
    while (i, j) != (0, 0):
        pi, pj = back[i][j]
        pairs.append((pi, i, pj, j))
        i, j = pi, pj
    out = []
    for gi, gi2, tj, tj2 in reversed(pairs):
        span = (spans[gi][0], spans[gi2 - 1][1])
        ws = toks[tj:tj2]
        if len(ws) == 1:
            out.append(span)
        else:
            w = tl[tj:tj2]
            at = span[0]
            for k in w:
                d = (span[1] - span[0]) * k / sum(w)
                out.append((at, at + d))
                at += d
    print(f'  paired by phonemes: "{sentence[:60]}..." ({n} groups, {m} words)')
    return out


def frames_db(y, rate):
    """The loudness of each 10 ms, in dB."""
    hop = rate // 100
    n = len(y) // hop
    return 20 * np.log10(np.sqrt(np.mean(y[:n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-9)


def squeeze(y, rel, rate, ref, most=0.16):
    """Shorten any quiet stretch inside a sentence to `most` seconds (Piper holds some commas for 0.28 s; the
    reference never pauses for 0.25 s, STYLE.md), moving the word times after each cut back with the sound.
    Quiet is 40 dB under the loudest 10 ms of the whole take (`ref`), as the pause check measures it: against each
    sentence's own peak, a quieter sentence's breathy comma (lessac: "thirty years, you", 0.34 s) never counted."""
    hop = rate // 100
    db = frames_db(y, rate)
    n = len(db)
    quiet = db < ref - 40
    runs, i = [], 0
    while i < n:
        if quiet[i]:
            j = i
            while j < n and quiet[j]:
                j += 1
            if (j - i) * hop > (most + 0.04) * rate and i > 0 and j < n:
                runs.append((i * hop, j * hop))
            i = j
        else:
            i += 1
    for a0, b0 in reversed(runs):
        keep = int(most * rate / 2)
        ca, cb = a0 + keep, b0 - keep
        y = np.concatenate([y[:ca], y[cb:]])
        d, at = (cb - ca) / rate, ca / rate
        rel = [(s - d if s >= cb / rate else min(s, at), e - d if e >= cb / rate else min(e, at)) for s, e in rel]
    return y, rel


raw, rate = [], None
for s in sentences:
    pcm, sr, spans = take(s)
    rate = rate or sr
    assert sr == rate
    toks = s.split()
    if len(spans) != len(toks):
        spans = match(s, toks, spans)
    raw.append((toks, pcm, spans))
ref = max(frames_db(np.frombuffer(pcm, np.int16).astype(float), rate).max() for _, pcm, _ in raw)

words, pcm_all, t0 = [], b'', 0.0
for i, (toks, pcm, spans) in enumerate(raw):
    # trim to the speech: the alignment's first phoneme can start after the voice does (the "A" of "A back scratcher"
    # sounds 50 ms before its phoneme's slot), so the sound itself decides, and a 6 ms fade at each end stops clicks
    x = np.frombuffer(pcm, np.int16).astype(float)
    hop = rate // 200
    db = 20 * np.log10(np.sqrt(np.convolve(x ** 2, np.ones(hop) / hop, 'same')) + 1e-9)
    loud = np.where(db > db.max() - 45)[0]
    speech_a = min(spans[0][0], loud[0] / rate)
    speech_b = max(spans[-1][1], loud[-1] / rate)
    lead = min(0.012, speech_a)
    c0, c1 = int((speech_a - lead) * rate), min(len(x), int((speech_b + 0.03) * rate))
    y = x[c0:c1].copy()
    f = int(0.006 * rate)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    rel = [(ws - c0 / rate, we - c0 / rate) for ws, we in spans]
    y, rel = squeeze(y, rel, rate, ref)
    cut = y.astype(np.int16).tobytes()
    for tok, (ws, we) in zip(toks, rel):
        m = re.match(r"^(.*?)([.,!?;:]*)$", tok)
        words.append({'w': m.group(1), 's': round(t0 + ws, 3), 'e': round(t0 + we, 3), 'p': m.group(2)})
    pcm_all += cut
    t0 += len(cut) / 2 / rate
    if i + 1 < len(sentences):
        gap = b'\x00\x00' * int(a.gap * rate)
        pcm_all += gap
        t0 += len(gap) / 2 / rate

pre = b'\x00\x00' * int(0.05 * rate)
post = b'\x00\x00' * int(0.6 * rate)
for w in words:
    w['s'] = round(w['s'] + 0.05, 3)
    w['e'] = round(w['e'] + 0.05, 3)
orig = pub / 'voice_orig.wav'
with wave.open(str(orig), 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(rate)
    o.writeframes(pre + pcm_all + post)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(orig), '-ar', '48000', '-ac', '1', str(pub / 'voice.wav')], check=True)
words_p.write_text(json.dumps(words, indent=1))
span = words[-1]['e'] - words[0]['s']
talk = sum(w['e'] - w['s'] for w in words)
print(f'{len(words)} words, {span:.2f} s from first to last, {len(words) / span * 60:.0f} words a minute, '
      f'last word ends {words[-1]["e"]:.2f} s; length {a.length}, gap {a.gap}; words fill {talk / span:.0%} of the span')

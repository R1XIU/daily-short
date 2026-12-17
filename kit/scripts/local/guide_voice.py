"""A guide voice, made locally for free, for timing the film while nobody can record one.

Festival (apt: festival, festvox-us-slt-hts) speaks the script sentence by sentence; each sentence is trimmed to its
speech and the sentences are joined with a short gap, because the reference's narrator talks 99% of the time and never
pauses for a quarter of a second (STYLE.md). Festival reports every word's timing (utt.save.words / utt.save.segs), so
words.json is exact for this take, in the script's own spelling. It is a GUIDE: the real voice (the user's own
recording through scripts/words.py, or ElevenLabs) replaces it, and the film follows because every time comes from W.

python -I scripts/local/guide_voice.py --film brain [--rate 1.22] [--gap 0.1]
Writes public/<film>/voice_orig.wav (the take as made), public/<film>/voice.wav, src/films/<film>/words.json.
"""
import argparse, json, re, subprocess, tempfile, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ap = argparse.ArgumentParser()
ap.add_argument('--film', required=True)
ap.add_argument('--rate', type=float, default=1.22)  # HTS speech rate: 1.22 puts the take near 205 words a minute
ap.add_argument('--gap', type=float, default=0.10)  # between sentences, seconds
a = ap.parse_args()

film = ROOT / 'src' / 'films' / a.film
pub = ROOT / 'public' / a.film
pub.mkdir(parents=True, exist_ok=True)
text = (film / 'script.txt').read_text().strip()
sentences = re.findall(r'[^.?!]+[.?!]', text)
tmp = Path(tempfile.mkdtemp(prefix='guide_'))


def letters(s):
    return re.sub(r'[^a-z0-9]', '', s.lower())


def labels(path):
    out = []
    for line in Path(path).read_text().splitlines():
        p = line.split()
        if len(p) == 3 and p[0] != '#':
            out.append((float(p[0]), p[2]))
    return out


def synth(i, s):
    scm = tmp / f's{i}.scm'
    q = s.replace('\\', '').replace('"', '')
    scm.write_text(f"""(voice_cmu_us_slt_arctic_hts)
(set! hts_engine_params (append hts_engine_params (list '("-r" {a.rate}))))
(set! utt (SynthText "{q}"))
(utt.save.wave utt "{tmp}/s{i}.wav" 'riff)
(utt.save.words utt "{tmp}/s{i}.words")
(utt.save.segs utt "{tmp}/s{i}.segs")
""")
    subprocess.run(['festival', '-b', str(scm)], check=True, capture_output=True)
    return tmp / f's{i}.wav', labels(tmp / f's{i}.words'), labels(tmp / f's{i}.segs')


def read_wav(p):
    with wave.open(str(p)) as w:
        return w.getframerate(), w.getsampwidth(), w.getnchannels(), w.readframes(w.getnframes())


words, pcm, rate, width, chans, t0 = [], b'', None, None, None, 0.0
for i, s in enumerate(sentences):
    wav, fw, segs = synth(i, s.strip())
    sr, sw, ch, data = read_wav(wav)
    rate, width, chans = rate or sr, width or sw, chans or ch
    assert (sr, sw, ch) == (rate, width, chans)
    paus = [(segs[j - 1][0] if j else 0.0, e) for j, (e, n) in enumerate(segs) if n == 'pau']
    # each festival word starts where the one before ended, or where a pause between them ended
    starts, prev = [], 0.0
    for e, _ in fw:
        st = prev
        for pa, pe in paus:
            if prev - 1e-6 <= pa and pe <= e + 1e-6:
                st = max(st, pe)
        starts.append(st)
        prev = e
    speech_a, speech_b = starts[0], fw[-1][0]
    # the script's own tokens, merged from festival's words by letters (possessives split, numbers spelled)
    toks = s.strip().split()
    j = 0
    for tok in toks:
        want, got, s0 = letters(tok), '', None
        while j < len(fw) and len(got) < len(want):
            s0 = starts[j] if s0 is None else s0
            got += letters(fw[j][1])
            e0 = fw[j][0]
            j += 1
        if got != want:
            raise SystemExit(f'could not match "{tok}" in "{s.strip()}" (festival: {got})')
        m = re.match(r"^(.*?)([.,!?;:]*)$", tok)
        words.append({'w': m.group(1), 's': round(t0 + s0 - speech_a, 3), 'e': round(t0 + e0 - speech_a, 3), 'p': m.group(2)})
    bps = sr * sw * ch
    lead = 0.02  # keep a breath of the onset
    cut = data[int(max(0, speech_a - lead) * sr) * sw * ch: int((speech_b + 0.03) * sr) * sw * ch]
    # shift this sentence's words by the onset we kept
    for w in words:
        if w['s'] >= t0 - 1e-9:
            w['s'] = round(w['s'] + min(lead, speech_a), 3)
            w['e'] = round(w['e'] + min(lead, speech_a), 3)
    pcm += cut
    t0 += len(cut) / bps
    if i + 1 < len(sentences):
        gap = b'\x00' * (int(a.gap * sr) * sw * ch)
        pcm += gap
        t0 += len(gap) / bps

# a short lead-in so the first word isn't on frame 0's edge, and a tail
pre = b'\x00' * (int(0.05 * rate) * width * chans)
post = b'\x00' * (int(0.6 * rate) * width * chans)
for w in words:
    w['s'] = round(w['s'] + 0.05, 3)
    w['e'] = round(w['e'] + 0.05, 3)
orig = pub / 'voice_orig.wav'
with wave.open(str(orig), 'wb') as o:
    o.setnchannels(chans); o.setsampwidth(width); o.setframerate(rate)
    o.writeframes(pre + pcm + post)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(orig), '-ar', '48000', '-ac', '1', str(pub / 'voice.wav')], check=True)
(film / 'words.json').write_text(json.dumps(words, indent=1))
talk = sum(w['e'] - w['s'] for w in words)
span = words[-1]['e'] - words[0]['s']
print(f'{len(words)} words, {span:.2f} s from first to last, {len(words) / span * 60:.0f} words a minute, '
      f'last word ends {words[-1]["e"]:.2f} s; rate {a.rate}, gap {a.gap}')

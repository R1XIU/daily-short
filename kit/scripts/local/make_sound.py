"""The brain film's music bed and effects, made in code (no ElevenLabs here: its host is blocked, and code-made sound
has no licence question). Writes public/<film>/music.wav, public/<film>/sfx/*.wav and src/films/<film>/sound.json.

python scripts/local/make_sound.py [--film brain] [--bpm 120]

The bed: a light marimba tune over pizzicato bass, a shaker and a soft woodblock, F major, I-vi-IV-V, steady from the
first second to the last (the reference's bed never stops: STYLE.md). The effects: one per story action, as many a
minute as the reference's effect count allows (11.7 to 23.9 a minute, STYLE.md), each placed on a word, so a new take
moves them with the words.
"""
import json, sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
ROOT = Path(__file__).resolve().parents[2]
args = sys.argv[1:]
film = args[args.index('--film') + 1] if '--film' in args else 'brain'
BPM = float(args[args.index('--bpm') + 1]) if '--bpm' in args else 120.0
pub = ROOT / 'public' / film
(pub / 'sfx').mkdir(parents=True, exist_ok=True)
words = json.loads((ROOT / 'src' / 'films' / film / 'words.json').read_text())
END = words[-1]['e'] + 0.45
rng = np.random.default_rng(7)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n, a, d):
    """Attack in samples, then an exponential decay with time constant d seconds."""
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def marimba(f, dur=0.6, vel=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    # a bar's partials: 1, 3.93, 9.24 (the tuned bar's), the upper ones dying fast
    x = np.sin(2 * np.pi * f * t) * env(n, 48, 0.32)
    x += 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * env(n, 24, 0.05)
    x += 0.12 * np.sin(2 * np.pi * f * 9.24 * t) * env(n, 12, 0.015)
    return vel * x


def pluck(f, dur=0.5, vel=1.0):
    """Karplus-Strong: a pizzicato string."""
    n = int(dur * SR)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    buf = sosfilt(butter(2, 2500, 'low', fs=SR, output='sos'), buf)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return vel * out * env(n, 24, 0.22)


def noise(n):
    return rng.uniform(-1, 1, n)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)


def highpass(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def add(buf, x, at, pan=0.0):
    i = int(at * SR)
    if i >= buf.shape[0]:
        return
    x = x[: buf.shape[0] - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + len(x), 0] += x * l
    buf[i:i + len(x), 1] += x * r


# ---------------------------------------------------------------- the bed
def bed():
    beat = 60.0 / BPM
    bar = 4 * beat
    length = END + 12  # longer than the film: mix.py trims it
    buf = np.zeros((int(length * SR), 2))
    # F major: F, Dm, Bb, C (I vi IV V), one bar each
    chords = [(53, [65, 69, 72]), (50, [62, 65, 69]), (46, [62, 65, 70]), (48, [64, 67, 72])]
    # a two-bar answer phrase per chord pair, in eighths (None = rest); scale degrees as midi
    tunes = [
        [77, None, 76, 77, 81, None, 79, 77],
        [74, None, 72, 74, 77, 76, 74, None],
        [74, None, 77, 79, 81, None, 79, 77],
        [76, 79, None, 76, 72, None, 74, 76],
    ]
    tunes_b = [
        [72, 77, 81, 77, 72, 77, 81, 84],
        [74, 77, 81, 77, 74, 77, 81, 77],
        [70, 74, 77, 74, 70, 74, 77, 82],
        [72, 76, 79, 76, 72, 76, 79, 84],
    ]
    t = 0.0
    k = 0
    while t < length:
        root, ch = chords[k % 4]
        tune = (tunes if (k // 4) % 2 == 0 else tunes_b)[k % 4]
        # pizzicato bass: root on 1, fifth on 3, a pickup on the "and" of 4
        add(buf, pluck(midi(root - 12), 0.6, 0.55), t, -0.15)
        add(buf, pluck(midi(root - 5), 0.5, 0.42), t + 2 * beat, -0.15)
        add(buf, pluck(midi(root - 12 + 12), 0.25, 0.25), t + 3.5 * beat, -0.15)
        # marimba chord stabs on the off-beats of 2 and 4 (soft)
        for b in (1.5, 3.5):
            for n in ch:
                add(buf, marimba(midi(n), 0.4, 0.09), t + b * beat, 0.25)
        # the marimba tune
        for i, n in enumerate(tune):
            if n is not None:
                vel = 0.32 if i % 2 == 0 else 0.24
                add(buf, marimba(midi(n), 0.55, vel), t + i * beat / 2, 0.1)
                add(buf, marimba(midi(n + 12), 0.2, vel * 0.18), t + i * beat / 2 + 0.003, 0.1)
        # round 18: a soft sustained pad under it all (the chord, held for the bar), so the bed never drops out between
        # the plucked notes: v1 and v2 measured a bed under the voice 93% of the time, spike 97%, flush 100%
        n = int(bar * SR)
        tt = np.arange(n) / SR
        swell = np.minimum(1, tt / 0.25) * np.minimum(1, (bar - tt) / 0.3)
        for m_ in ch:
            f = midi(m_ - 12)
            add(buf, 0.05 * swell * (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * (1 + 0.15 * np.sin(2 * np.pi * 4.5 * tt)), t, 0.0)
        # shaker on every eighth, accent on the off-beat
        for i in range(8):
            s = highpass(noise(int(0.07 * SR)), 6000) * env(int(0.07 * SR), 96, 0.018)
            add(buf, s * (0.05 if i % 2 == 0 else 0.085), t + i * beat / 2, 0.45)
        # woodblock on 2 and 4
        for b in (1, 3):
            n = int(0.08 * SR)
            tt = np.arange(n) / SR
            wb = np.sin(2 * np.pi * 1180 * tt) * env(n, 8, 0.012) + 0.4 * np.sin(2 * np.pi * 2650 * tt) * env(n, 8, 0.006)
            add(buf, 0.12 * wb, t + b * beat, -0.4)
        t += bar
        k += 1
    buf = buf / (np.abs(buf).max() + 1e-9) * 0.8
    return buf


# ---------------------------------------------------------------- the effects: (signal, where its peak is, s)
def whoosh(dur=0.9, lo=300, hi=3200, peak=0.55):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = noise(n)
    # a swept band: rises to the peak, falls after
    out = np.zeros(n)
    hop = 1024
    for i in range(0, n, hop):
        u = i / n
        c = lo + (hi - lo) * np.sin(np.pi * min(1, u / (peak / dur) * 0.5 if u < peak / dur else 0.5 + 0.5 * (u - peak / dur) / (1 - peak / dur)))
        seg = x[max(0, i - 512):i + hop]
        y = bandpass(seg, max(80, c * 0.6), min(SR / 2 - 100, c * 1.6))
        out[i:i + hop] = y[-len(out[i:i + hop]):]
    shape = np.where(t < peak, (t / peak) ** 2, np.exp(-(t - peak) / 0.12))
    return out * shape, peak


def pop():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    f = 900 * np.exp(-t / 0.03) + 220
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 24, 0.05)
    x += 0.6 * highpass(noise(n), 3000) * env(n, 4, 0.004)
    # the spring: a short boing
    b = np.sin(2 * np.pi * np.cumsum(330 + 60 * np.sin(2 * np.pi * 18 * t)) / SR) * env(n, 240, 0.09) * 0.4
    return x + b, 0.005


def clunk():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    thump = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t / 0.06) + 55) / SR) * env(n, 48, 0.08)
    click = bandpass(noise(n), 1800, 5200) * env(n, 4, 0.01)
    ring = (np.sin(2 * np.pi * 1530 * t) + 0.6 * np.sin(2 * np.pi * 2410 * t)) * env(n, 4, 0.06) * 0.15
    # a ratchet before the clunk: four quick clicks
    out = thump + 0.7 * click + ring
    pre = np.zeros(int(0.18 * SR))
    for i in range(4):
        j = int(i * 0.04 * SR)
        m = int(0.015 * SR)
        pre[j:j + m] += bandpass(noise(m), 2500, 7000) * env(m, 4, 0.003) * 0.5
    return np.concatenate([pre, out]), len(pre) / SR + 0.002


def whirr(dur=2.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    saw = 2 * ((t * 62) % 1) - 1
    rattle = (np.sin(2 * np.pi * 23 * t) > 0.2).astype(float)
    x = lowpass(saw, 900) * (0.6 + 0.4 * rattle)
    x += 0.35 * bandpass(noise(n), 1500, 4000) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t))
    # springy flicks (the feathers)
    for k in range(int(dur * 9)):
        j = int(rng.uniform(0, dur - 0.1) * SR)
        m = int(0.06 * SR)
        tt = np.arange(m) / SR
        x[j:j + m] += 0.5 * np.sin(2 * np.pi * np.cumsum(2200 - 9000 * tt) / SR) * env(m, 8, 0.015)
    shape = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.4)
    return x * shape, 0.15


def tube(dur=2.3):
    """Pneumatic: a hiss that pans with the capsule; the peak is near the start (the push), then it travels."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bandpass(noise(n), 900, 6000)
    shape = np.minimum(1, t / 0.05) * np.exp(-t / 0.9) * 0.8 + 0.2 * np.minimum(1, (dur - t) / 0.3)
    thunk = np.sin(2 * np.pi * np.cumsum(180 * np.exp(-t / 0.05) + 70) / SR) * env(n, 24, 0.05)
    return x * shape * 0.7 + 0.8 * thunk, 0.06


def printer(dur=0.9):
    n = int(dur * SR)
    out = np.zeros(n)
    for k in range(int(dur / 0.045)):
        j = int(k * 0.045 * SR)
        m = int(0.02 * SR)
        out[j:j + m] += bandpass(noise(m), 1800, 6500) * env(m, 4, 0.004) * (0.6 + 0.4 * (k % 2))
    t = np.arange(n) / SR
    out += 0.15 * np.sin(2 * np.pi * 220 * t) * (np.sin(2 * np.pi * 22 * t) > 0)
    return out * np.minimum(1, (dur - t) / 0.08), 0.02


def stamp():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(160 * np.exp(-t / 0.04) + 60) / SR) * env(n, 24, 0.09)
    x += 0.6 * lowpass(noise(n), 2500) * env(n, 8, 0.02)
    return x, 0.003


def ratchet(dur=0.95, clicks=8):
    n = int(dur * SR)
    out = np.zeros(n)
    for k in range(clicks):
        j = int(k * dur / clicks * SR)
        m = int(0.03 * SR)
        tt = np.arange(m) / SR
        out[j:j + m] += (bandpass(noise(m), 2000, 6000) * env(m, 4, 0.004) + 0.4 * np.sin(2 * np.pi * (1400 - 40 * k) * tt) * env(m, 4, 0.01))
    return out, 0.01


def alarm(dur=1.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.where((t * 4) % 1 < 0.5, 880, 660)
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 2) / SR)
    x = lowpass(x, 3500)
    return x * np.minimum(1, t / 0.01) * np.minimum(1, (dur - t) / 0.2), 0.02


def slam():
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for fr, a, d in [(180, 1, 0.5), (437, 0.6, 0.35), (811, 0.5, 0.25), (1267, 0.35, 0.18), (2213, 0.25, 0.1)]:
        x += a * np.sin(2 * np.pi * fr * t) * env(n, 8, d)
    x += 0.8 * lowpass(noise(n), 1800) * env(n, 8, 0.03)
    x += 1.2 * np.sin(2 * np.pi * np.cumsum(90 * np.exp(-t / 0.08) + 45) / SR) * env(n, 24, 0.15)
    return x, 0.004


def zip_up(dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 400 + 2600 * (t / dur) ** 2
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.5 + 0.5 * bandpass(noise(n), 2000, 8000)
    return x * (t / dur) ** 1.5 * np.minimum(1, (dur - t) / 0.02 + 0.0), dur - 0.03


def ding():
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * 1318.5 * m * t) * env(n, 8, d) for m, a, d in [(1, 1, 0.6), (2.76, 0.4, 0.2), (5.4, 0.2, 0.08)])
    return x, 0.002


def boing():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    f = 180 + 260 * np.exp(-t / 0.18) * (1 + 0.15 * np.sin(2 * np.pi * 22 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 48, 0.2), 0.01


def tickle(dur=0.55, taps=7):
    """fingers wiggling: quick squeaky taps, up and down in pitch"""
    n = int(dur * SR)
    x = np.zeros(n)
    for i in range(taps):
        at = int(i * dur / taps * SR)
        m = int(0.05 * SR)
        t = np.arange(m) / SR
        f = (1700 + 700 * np.sin(i * 1.9)) * (1 + 0.25 * np.exp(-t / 0.01))
        blip = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.012)
        x[at:at + m] += blip[:len(x[at:at + m])] * (0.6 + 0.4 * (i % 2))
    return x, 0.02


def save(name, sig):
    x, peak = sig
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    wavfile.write(pub / 'sfx' / f'{name}.wav', SR, (x * 32767).astype(np.int16))
    return peak


peaks = {
    'whoosh_in': save('whoosh_in', whoosh(1.1, 250, 2600, 0.7)),
    'whoosh': save('whoosh', whoosh(0.8, 400, 3600, 0.45)),
    'whoosh_head': save('whoosh_head', whoosh(1.2, 200, 4200, 0.8)),
    'pop': save('pop', pop()),
    'clunk': save('clunk', clunk()),
    'whirr': save('whirr', whirr(2.4)),
    'tube': save('tube', tube(2.4)),
    'printer': save('printer', printer(0.8)),
    'stamp': save('stamp', stamp()),
    'ratchet': save('ratchet', ratchet(0.85, 8)),
    'alarm': save('alarm', alarm(1.3)),
    'slam': save('slam', slam()),
    'zip': save('zip', zip_up(0.3)),
    'ding': save('ding', ding()),
    'boing': save('boing', boing()),
    'whip': save('whip', whoosh(0.45, 600, 4200, 0.2)),
    'tickle': save('tickle', tickle()),
}
m = bed()
wavfile.write(pub / 'music.wav', SR, (m * 32767).astype(np.int16))

# every effect on a word (mix.py reads "word", "word#n", "word.e", with an offset), so a new take moves them
E = lambda name, when, gain, fade=0.1, trim=None: [f'{name}.wav', when, round(peaks[name], 3), gain, trim, fade]
events = [
    E('whoosh_in', 'If+0.62', -10),           # the flight in through the window
    # round 10: their first quarter carries the most effects (spike: 13 of 24); ours had 1 of 17
    # round 31: the log is a cut now (round 27), not a whip: one pop on the cut instead of a whoosh and a later pop
    E('pop', 'for-0.08', -15),                 # the cut to the TICKLE LOG
    E('whip', "wouldn't+0.1", -15),            # and back to his face
    E('tickle', 'digs+0.05', -14),             # his fingers in his ribs
    E('pop', 'nothing+0.05', -8),              # the toast pops on "nothing"
    E('tickle', 'wiggles+0.05', -14),          # Mabel's one finger
    E('whip', 'across+0.3', -14),              # the whip across the kitchen to Otto
    E('boing', "he's-0.08", -12),              # he goes off laughing
    E('zip', 'serious+0.02', -14),             # the snap in on "serious"
    # round 31: a pop on each punch-in to his blank face (round 26), on the cut (the caption's 0.1 s lead)
    E('pop', 'Nothing-0.08', -12),
    E('pop', 'Nothing#1-0.08', -12),
    E('whoosh', 'One+0.75', -13),              # the flight into the garage
    E('clunk', 'pulls+0.33', -7),              # his pull
    E('whirr', 'The-0.1', -12, 0.3),          # the arms go wild
    E('clunk', 'pulls#1+0.33', -7),            # her pull
    E('whirr', 'pulls#1+0.4', -12, 0.3),
    E('whoosh', 'whole-0.1', -14),             # out to the street
    E('whoosh_head', 'His+0.4', -9),           # into his head: round 32, its peak on the cut into the brain (His+0.42), not 0.2 s before
    E('printer', 'sends+0.05', -15),           # the order prints
    E('tube', 'copy+0.02', -13, 0.3),          # the copy down the tube
    E('stamp', 'predicts+0.17', -8),           # the cerebellum stamps it
    E('ratchet', 'turns+0.05', -12),           # the dial turned down
    E('clunk', 'pulls#2+0.33', -9),            # his pull again
    E('ding', 'hides+0.05', -16, 0.4),         # hides it
    E('clunk', 'pulls#3+0.33', -9),            # her pull again
    E('alarm', 'no-0.02', -14, 0.2),           # no warning
    E('slam', 'hits+0.08', -8, 0.4),           # full strength
    E('zip', 'fool-0.2', -15),                 # the push onto the DELAY dial
]
sound = {
    '_about': 'The mix for scripts/mix.py (made by scripts/local/make_sound.py: edit there and re-run). Each event: [file in public/<film>/sfx/, when its peak lands (a word, so a new take moves it), the peak\'s offset in the file, gain dB, trim, fade-out s].',
    'end': 'last+0.45',
    'music': 'music.wav',
    'bed_under': 17.5,  # round 18: 19 sat 3 dB under spike's bed (-36.7 against -33.4 dB)
    # round 28: the effects' gains were set (rounds 9 to 18) against the Festival take at -24.9 LUFS; mix.py moves
    # them with the voice from there, so another take keeps the same balance
    'fx_voice_lufs': -24.9,
    'voice_eq': 'highpass=f=80,bass=g=1.5:f=150:w=0.7,highshelf=g=2:f=6000:w=0.7',
    'lufs': -14,
    'ceiling_db': -2.0,  # round 13: spike's true peak is -2.2 dBFS; v1 sat at -1.2
    'events': events,
}
(ROOT / 'src' / 'films' / film / 'sound.json').write_text(json.dumps(sound, indent=1))
print(f'music {len(m) / SR:.1f} s at {BPM:.0f} bpm, {len(peaks)} effects, {len(events)} events ({len(events) / END * 60:.1f} a minute) -> {pub}')

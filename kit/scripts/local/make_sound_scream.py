"""The template for a new film's sound (copy to make_sound_<film>.py): a CALM music bed and the effects, made in code
(no paid service, no licence question). The user asked on 2026-12-19 for calm music ("잔잔한 음악") on every film from
then on: about 80 bpm, a held chord, a low pluck, a soft celesta arpeggio and an echo; no drums or ostinato.

python scripts/local/make_sound_scream.py [<film>] [<out folder>]

In the copy: set film, the six anchor words (T_TRY ... T_FULL: the bar lines land on T_TRY and T_LIFE, the last chord
on T_FULL) and the events list (one effect per story action, on words; 11.7 to 23.9 a minute, STYLE.md).
Writes public/<film>/music.wav, public/<film>/sfx/*.wav and src/films/<film>/sound.json, or only music.wav into
<out folder> when one is given (to try a bed without touching a film).
"""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt


SR = 48000
ROOT = Path(__file__).resolve().parents[2]
import sys
film = sys.argv[1] if len(sys.argv) > 1 else 'scream'
TRY_OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else None
pub = ROOT / 'public' / film
if not TRY_OUT:
    (pub / 'sfx').mkdir(parents=True, exist_ok=True)
words = json.loads((ROOT / 'src' / 'films' / film / 'words.json').read_text())
END = words[-1]['e'] + 1.7
rng = np.random.default_rng(11)


def word(w, n=0, end=False):
    hits = [x for x in words if x['w'] == w]
    return hits[n]['e' if end else 's']


T_TRY = word('See')
T_PRESS = word('Snow')
T_SINK = word('Crack')
T_STILL = word('When')
T_LIFE = word('So', 2)
T_FULL = word('step')
n_bars = max(1, round((T_LIFE - T_TRY) / (240 / 80)))  # calm: about 80 bpm
BAR = (T_LIFE - T_TRY) / n_bars
BEAT = BAR / 4
BPM = 60 / BEAT
ORIGIN = T_TRY % BAR - BAR


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n, a, d):
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    if a > 0:
        e[:a] *= np.linspace(0, 1, a)
    return e


def noise(n):
    return rng.uniform(-1, 1, n)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def lowpass(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)


def highpass(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def sweep(f):
    """a sine whose frequency follows the array f (Hz per sample)"""
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def add(buf, x, at, pan=0.0):
    i = int(round(at * SR))
    if i < 0:
        x = x[-i:]
        i = 0
    if i >= buf.shape[0] or len(x) == 0:
        return
    x = x[: buf.shape[0] - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + len(x), 0] += x * l
    buf[i:i + len(x), 1] += x * r


# ---------------------------------------------------------------- instruments
def marimba(f, dur=0.6, vel=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * env(n, 48, 0.32)
    x += 0.35 * np.sin(2 * np.pi * f * 3.93 * t) * env(n, 24, 0.05)
    x += 0.12 * np.sin(2 * np.pi * f * 9.24 * t) * env(n, 12, 0.015)
    return vel * x


def celesta(f, dur=1.4, vel=1.0):
    """a small bell: a clear fundamental, a soft octave and a faint inharmonic shimmer, a long ring"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) * env(n, 24, 0.55)
    x += 0.3 * np.sin(2 * np.pi * f * 2.0 * t) * env(n, 12, 0.25)
    x += 0.1 * np.sin(2 * np.pi * f * 4.07 * t) * env(n, 8, 0.06)
    return vel * x


def pluck(f, dur=0.5, vel=1.0):
    n = int(dur * SR)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    buf = sosfilt(butter(2, 2500, 'low', fs=SR, output='sos'), buf)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return vel * out * env(n, 24, 0.22)


def pad(notes, dur, vel=0.05, trem=0.0, bright=0.25):
    """a soft held chord; trem > 0 pulses it in eighths (the pressure)"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    swell = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.3)
    x = np.zeros(n)
    for m in notes:
        f = midi(m)
        x += np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.003 * t) + bright * np.sin(4 * np.pi * f * t)
    x *= 1 + 0.15 * np.sin(2 * np.pi * 4.5 * t)
    if trem > 0:
        ph = (t / (BEAT / 2)) % 1
        x *= 1 - trem + trem * np.exp(-ph * 4)
    return vel * swell * x


def shaker(vel):
    n = int(0.07 * SR)
    return highpass(noise(n), 6000) * env(n, 96, 0.018) * vel


def woodblock(vel):
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    return vel * (np.sin(2 * np.pi * 1180 * t) * env(n, 8, 0.012) + 0.4 * np.sin(2 * np.pi * 2650 * t) * env(n, 8, 0.006))


def thump(vel):
    """a soft low drum: the deep's heartbeat"""
    n = int(0.4 * SR)
    t = np.arange(n) / SR
    return vel * sweep(70 * np.exp(-t / 0.05) + 48) * env(n, 48, 0.12)


def jingle(vel=1.0, dur=0.42):
    """one shake of a strap of sleigh bells: many small high bells, each a hair off the beat"""
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(9):
        j = int(rng.uniform(0, 0.028) * SR)
        m = n - j
        tt = np.arange(m) / SR
        f = rng.uniform(3300, 6400)
        out[j:] += (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 1.48 * tt)) * env(m, 30, rng.uniform(0.05, 0.12)) * rng.uniform(0.4, 1.0)
    out += 0.5 * highpass(noise(n), 6500) * env(n, 40, 0.03)
    return vel * out / 5


# ---------------------------------------------------------------- the bed: calm (the user, 2026-12-19: "잔잔한 음악")
# A slow, soft bed from the hook to the end: a warm held chord each bar, a low plucked root, a celesta arpeggio that
# thins and thickens with the story, a soft echo. No drums, no shaker, no woodblock, no pizzicato ostinato: nothing
# that pushes. The story's turns change the chords (major while it's fun, a gentle minor through the trouble, major
# again at the end), not the energy.
def section(t):
    if t < T_TRY - 0.01:
        return 'hook'
    if t < T_PRESS - BAR / 2:
        return 'try'
    if t < T_SINK - BAR / 2:
        return 'trouble'
    if t < T_STILL - BAR / 2:
        return 'low'
    if t < T_LIFE - 0.01:
        return 'still'
    return 'end'


def echo(buf, d=0.31, fb=0.32, mix=0.28):
    """a soft stereo echo, its repeats darker each time"""
    n = int(d * SR)
    wet = np.zeros_like(buf)
    x = buf.copy()
    for k in range(1, 5):
        x = np.stack([lowpass(x[:, c], 3500) for c in range(2)], axis=1) * fb
        sh = n * k
        if sh >= len(buf):
            break
        wet[sh:, (k % 2)] += x[: len(buf) - sh, 0] + x[: len(buf) - sh, 1] * 0.5
    return buf + wet * mix


def bed():
    length = END + 12
    buf = np.zeros((int(length * SR), 2))
    major = [(50, [62, 66, 69, 73]), (55, [62, 67, 71, 74]), (47, [62, 66, 69, 71]), (57, [61, 64, 69, 73])]  # Dmaj7 G Bm7 A
    minor = [(47, [62, 66, 69, 71]), (55, [62, 66, 67, 71]), (52, [62, 64, 67, 71]), (54, [61, 64, 66, 70])]  # Bm7 Gmaj7 Em7 F#7
    # an eight-bar melody of our own for a music box, one that tiptoes and then sits down: (beat, midi, length in beats)
    tune = [[(0, 74, .5), (1, 78, .5), (2, 81, 1.5)], [(0, 79, .5), (1, 83, .5), (2, 81, 1), (3, 79, 1)], [(0, 78, .5), (1, 74, .5), (2, 76, 1.5), (3.5, 78, .5)], [(0, 76, 2), (2.5, 73, .5), (3, 74, 1)],
            [(0, 74, .5), (1, 78, .5), (2, 86, 1.5)], [(0, 83, .5), (1, 81, .5), (2, 79, 1), (3, 83, 1)], [(0, 81, 1), (1.5, 78, .5), (2, 74, 1), (3, 78, 1)], [(0, 76, .5), (1, 73, .5), (2, 74, 2)]]
    t = ORIGIN
    k = 0
    while t < length:
        sec = section(max(0.0, t + 0.01))
        root, ch = (minor if sec in ('trouble', 'low') else major)[k % 4]
        add(buf, pad([m - 12 for m in ch], BAR, 0.045, bright=0.08), t)
        add(buf, pluck(midi(root - 12), 1.6, 0.28), t, -0.1)
        if sec in ('hook', 'try', 'end'):
            for b, m, ln in tune[k % 8]:
                add(buf, celesta(midi(m), 1.9, 0.085), t + b * BEAT, 0.12)
        if sec == 'still':  # the facts: the same tune at half pace, a bar of it over two, low and soft
            for b, m, ln in tune[(k // 2) % 8]:
                if k % 2 == int(b >= 2):
                    add(buf, marimba(midi(m - 12), 1.0, 0.10), t + (b % 2) * 2 * BEAT, 0.15)
        for b in (1, 3):  # a soft wooden step on the off beats: tiptoe
            add(buf, marimba(midi(ch[1]), 0.5, 0.05), t + b * BEAT, -0.3)
        if sec == 'hook':
            add(buf, celesta(midi(ch[-1] + 12), 2.2, 0.10), t, 0.25)
        elif sec in ('try', 'end'):
            # the arpeggio in eighths, up and back, soft
            arp = [ch[0], ch[1], ch[2], ch[3], ch[2] + 12, ch[3], ch[2], ch[1]]
            for i, m in enumerate(arp):
                add(buf, celesta(midi(m + 12), 1.2, 0.05 if i % 2 == 0 else 0.036), t + i * BEAT / 2, 0.3 - 0.6 * (i % 2))
            add(buf, marimba(midi(ch[0]), 0.8, 0.06), t + 2 * BEAT, -0.2)
        elif sec == 'trouble':
            # quarter notes only, lower: the worry, still gentle
            for i, m in enumerate([ch[0], ch[2], ch[1], ch[3]]):
                add(buf, celesta(midi(m), 1.4, 0.08), t + i * BEAT, 0.25 - 0.5 * (i % 2))
        elif sec in ('low', 'still'):
            add(buf, celesta(midi(ch[2] + 12), 2.4, 0.07), t, 0.2)
            add(buf, celesta(midi(ch[3]), 2.0, 0.05), t + 2 * BEAT, -0.2)
        t += BAR
        k += 1
    # the last chord rings out on the last line
    for m in [50, 66, 69, 73, 78]:
        add(buf, celesta(midi(m + 12), 3.0, 0.08), T_FULL, 0.0)
        add(buf, pad([m - 12], 3.5, 0.03, bright=0.05), T_FULL, 0.0)
    buf = np.stack([lowpass(buf[:, c], 6000) for c in range(2)], axis=1)
    buf = echo(buf)
    buf = buf / (np.abs(buf).max() + 1e-9) * 0.8
    return buf


# ---------------------------------------------------------------- the effects: (signal, where its peak is, s)
def whoosh(dur=0.9, lo=300, hi=3200, peak=0.55, under=False):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = noise(n)
    out = np.zeros(n)
    hop = 1024
    for i in range(0, n, hop):
        u = i / n
        p = peak / dur
        c = lo + (hi - lo) * np.sin(np.pi * (u / p * 0.5 if u < p else 0.5 + 0.5 * (u - p) / (1 - p)))
        seg = x[max(0, i - 512):i + hop]
        y = bandpass(seg, max(80, c * 0.6), min(SR / 2 - 100, c * 1.6))
        out[i:i + hop] = y[-len(out[i:i + hop]):]
    shape = np.where(t < peak, (t / peak) ** 2, np.exp(-(t - peak) / 0.12))
    out = out * shape
    if under:
        out = lowpass(out, 900) * 2.0 + 0.4 * sweep(np.full(n, 55.0)) * shape
    return out, peak


def fall(dur=1.5):
    """a cartoon falling whistle, high to low, loudest at the end (the impact)"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 2600 * (1 - 0.72 * (t / dur) ** 1.3)
    x = sweep(f) * (0.25 + 0.75 * (t / dur) ** 2)
    x += 0.3 * sweep(f * 1.5) * (t / dur) ** 3
    return x * np.minimum(1, (dur - t) / 0.02), dur - 0.02


def big_splash():
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    boom = 1.4 * sweep(85 * np.exp(-t / 0.15) + 38) * env(n, 48, 0.45)
    crash = lowpass(noise(n), 3200) * env(n, 24, 0.35)
    hiss = highpass(noise(n), 2500) * env(n, 48, 0.6) * 0.5
    drops = np.zeros(n)
    for _ in range(40):  # the spray coming down
        j = int(rng.uniform(0.3, 2.2) * SR)
        m = int(0.03 * SR)
        drops[j:j + m] += bandpass(noise(m), 1500, 6000) * env(m, 4, 0.006) * rng.uniform(0.1, 0.4)
    return boom + crash + hiss + drops, 0.01


def splash(size=1.0):
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    x = lowpass(noise(n), 4500) * env(n, 24, 0.16 * size)
    x += 0.6 * sweep(220 * np.exp(-t / 0.04) + 90) * env(n, 24, 0.06)
    for _ in range(12):
        j = int(rng.uniform(0.15, 0.9) * SR)
        m = int(0.025 * SR)
        x[j:j + m] += bandpass(noise(m), 2000, 7000) * env(m, 4, 0.005) * 0.3
    return x, 0.01


def bell():
    """a ship's bell, struck twice"""
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    one = sum(a * np.sin(2 * np.pi * 880 * m * t) * env(n, 8, d) for m, a, d in [(1, 1, 0.8), (2.0, 0.5, 0.4), (2.76, 0.4, 0.25), (5.4, 0.2, 0.08)])
    out = np.zeros(n + int(0.28 * SR))
    out[:n] += one
    out[int(0.28 * SR):] += one * 0.8
    return out, 0.002


def inhale(dur=0.7):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bandpass(noise(n), 700, 2600) * (t / dur) ** 1.5
    x += 0.5 * bandpass(noise(n), 2600, 5000) * (t / dur) ** 2
    return x * np.minimum(1, (dur - t) / 0.04), dur - 0.05


def bubbles(dur=1.2, k=14, lo=300, hi=900):
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(k):
        j = int(rng.uniform(0, dur - 0.12) * SR)
        m = int(rng.uniform(0.04, 0.09) * SR)
        tt = np.arange(m) / SR
        f0 = rng.uniform(lo, hi)
        out[j:j + m] += sweep(f0 * (1 + 3 * tt / tt[-1])) * env(m, 24, 0.02) * rng.uniform(0.4, 1.0)
    return out, 0.05


def squeal(dur=1.3):
    """the ears: a thin whine that climbs"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 2600 + 900 * (t / dur) + 60 * np.sin(2 * np.pi * 7 * t)
    x = sweep(f) * np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.25)
    x += 0.25 * sweep(f * 1.01) * np.minimum(1, t / 0.3)
    return x, 0.4


def squeak(dur=0.42):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 900 + 500 * np.sin(np.pi * t / dur) + 120 * np.sin(2 * np.pi * 38 * t)
    return sweep(f) * np.sin(np.pi * t / dur) ** 0.5, 0.1


def pop():
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    x = sweep(900 * np.exp(-t / 0.03) + 220) * env(n, 24, 0.05)
    x += 0.6 * highpass(noise(n), 3000) * env(n, 4, 0.004)
    x += 0.4 * sweep(330 + 60 * np.sin(2 * np.pi * 18 * t)) * env(n, 240, 0.09)
    return x, 0.005


def clunk():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    th = sweep(120 * np.exp(-t / 0.06) + 55) * env(n, 48, 0.08)
    click = bandpass(noise(n), 1800, 5200) * env(n, 4, 0.01)
    ring = (np.sin(2 * np.pi * 1530 * t) + 0.6 * np.sin(2 * np.pi * 2410 * t)) * env(n, 4, 0.06) * 0.15
    return th + 0.7 * click + ring, 0.002


def sonar():
    n = int(1.8 * SR)
    t = np.arange(n) / SR
    p = np.sin(2 * np.pi * 1320 * t) * env(n, 96, 0.35) + 0.15 * np.sin(2 * np.pi * 2640 * t) * env(n, 96, 0.12)
    echo = np.zeros(n)
    d = int(0.42 * SR)
    echo[d:] = p[:-d] * 0.3
    return p + echo, 0.003


def twinkle():
    out = np.zeros(int(1.4 * SR))
    for i, m in enumerate([93, 96, 100, 98, 103]):
        add2(out, celesta(midi(m), 0.9, 0.6 - 0.06 * i), 0.07 * i)
    return out, 0.003


def add2(buf, x, at):
    i = int(at * SR)
    x = x[: len(buf) - i]
    buf[i:i + len(x)] += x


def snap():
    """the anglerfish's jaws: a hard click and a low gulp"""
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    x = bandpass(noise(n), 1500, 6000) * env(n, 4, 0.006) * 1.3
    x += 0.9 * sweep(140 * np.exp(-t / 0.05) + 60) * env(n, 24, 0.12)
    return x, 0.002


def ratchet(dur=0.6, clicks=9):
    n = int(dur * SR)
    out = np.zeros(n)
    for k in range(clicks):
        j = int(k * dur / clicks * SR)
        m = int(0.03 * SR)
        tt = np.arange(m) / SR
        out[j:j + m] += bandpass(noise(m), 2000, 6000) * env(m, 4, 0.004) + 0.4 * np.sin(2 * np.pi * (1400 + 60 * k) * tt) * env(m, 4, 0.01)
    return out, dur - 0.05


def foam(dur=0.7):
    """foam squeezed: a rubbing squeak in bursts"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bandpass(noise(n), 1800, 4200) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 26 * t)))
    x += 0.4 * sweep(1300 + 400 * np.sin(2 * np.pi * 3 * t)) * (np.sin(2 * np.pi * 13 * t) > 0)
    return x * np.sin(np.pi * t / dur), 0.2


def groan(dur=1.8):
    """the hull: a low metal groan bending in pitch"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 72 + 10 * np.sin(2 * np.pi * 0.7 * t) + 6 * np.sin(2 * np.pi * 2.3 * t)
    saw = 2 * ((np.cumsum(f) / SR) % 1) - 1
    x = bandpass(saw, 120, 900) * 1.5 + 0.3 * bandpass(noise(n), 300, 1200) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t))
    shape = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4)
    return x * shape, 0.5


def thud():
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    x = 1.3 * sweep(95 * np.exp(-t / 0.07) + 40) * env(n, 24, 0.2)
    x += 0.5 * lowpass(noise(n), 900) * env(n, 8, 0.05)
    return x, 0.004


def hiss(dur=1.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = highpass(noise(n), 2500) * np.minimum(1, t / 0.01) * (0.6 + 0.4 * np.exp(-t / 0.3)) * np.minimum(1, (dur - t) / 0.3)
    return x, 0.02


def crunch():
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for fr, a, d in [(160, 1, 0.4), (391, 0.6, 0.3), (743, 0.45, 0.2), (1187, 0.3, 0.14)]:
        x += a * np.sin(2 * np.pi * fr * t) * env(n, 8, d)
    for _ in range(25):  # crackles
        j = int(rng.uniform(0, 0.35) * SR)
        m = int(0.012 * SR)
        x[j:j + m] += bandpass(noise(m), 800, 5000) * rng.uniform(0.5, 1.2)
    x += 1.0 * sweep(80 * np.exp(-t / 0.1) + 40) * env(n, 24, 0.2)
    return x, 0.005


def land():
    n = int(1.1 * SR)
    t = np.arange(n) / SR
    x = 1.4 * sweep(70 * np.exp(-t / 0.1) + 34) * env(n, 48, 0.25)
    x += 0.6 * lowpass(noise(n), 600) * env(n, 24, 0.25)
    b, _ = bubbles(1.0, 8, 200, 500)
    x[: len(b)] += 0.35 * b
    return x, 0.01


def chatter(dur=0.7):
    """teeth chattering in the cold"""
    n = int(dur * SR)
    out = np.zeros(n)
    k = 0
    while k * 0.045 < dur - 0.03:
        j = int(k * 0.045 * SR)
        m = int(0.015 * SR)
        out[j:j + m] += bandpass(noise(m), 2500, 7000) * env(m, 4, 0.003) * (0.7 + 0.3 * (k % 2))
        k += 1
    return out, 0.02


def scurry(dur=1.1):
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(46):
        j = int(rng.uniform(0, dur - 0.03) * SR)
        m = int(0.012 * SR)
        tt = np.arange(m) / SR
        out[j:j + m] += np.sin(2 * np.pi * rng.uniform(2500, 4500) * tt) * env(m, 4, 0.003) * rng.uniform(0.3, 1.0)
    return out * np.minimum(1, np.arange(n) / SR / 0.1), 0.1


def bloop():
    n = int(0.35 * SR)
    t = np.arange(n) / SR
    return sweep(240 + 520 * (t / 0.35) ** 0.7) * env(n, 48, 0.09), 0.02


def munch(times=4):
    n = int(0.8 * SR)
    out = np.zeros(n)
    for i in range(times):
        j = int(i * 0.17 * SR)
        m = int(0.09 * SR)
        tt = np.arange(m) / SR
        out[j:j + m] += bandpass(noise(m), 500, 3500) * env(m, 8, 0.025) + 0.4 * np.sin(2 * np.pi * 180 * tt) * env(m, 8, 0.02)
    return out, 0.01


def sparkle(dur=1.1):
    """a rising glitter to the last line"""
    n = int(dur * SR)
    out = np.zeros(n)
    for i, m in enumerate([84, 88, 91, 96, 100, 103]):
        add2(out, celesta(midi(m), 0.8, 0.35 + 0.08 * i), i * (dur - 0.1) / 6)
    t = np.arange(n) / SR
    out += 0.2 * highpass(noise(n), 7000) * (t / dur) ** 2
    return out, dur - 0.18


def save(name, sig):
    x, peak = sig
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    if not TRY_OUT:
        wavfile.write(pub / 'sfx' / f'{name}.wav', SR, (x * 32767).astype(np.int16))
    return peak


def rocket(dur=1.3):
    """a little rocket: a rumble that swells and a hiss on top"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = 1.2 * lowpass(noise(n), 400) + 0.35 * bandpass(noise(n), 1500, 5000)
    x += 0.5 * sweep(60 + 25 * t / dur)
    return x * np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.4), 0.3


def boing(dur=0.8):
    """stretched like a rubber band: a twang that bends up and wobbles"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 180 + 520 * (1 - np.exp(-t / 0.18)) + 40 * np.sin(2 * np.pi * 11 * t) * np.exp(-t / 0.3)
    x = sweep(f) + 0.4 * sweep(f * 2.01)
    return x * env(n, 24, 0.35), 0.03


def tapestop(dur=1.4):
    """slowing down: a tone whose pitch and speed sink to nothing"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 660 * (1 - t / dur) ** 1.6 + 30
    x = sweep(f) + 0.5 * sweep(f * 1.5) + 0.3 * bandpass(noise(n), 300, 2000) * (1 - t / dur)
    return x * np.minimum(1, t / 0.03) * (1 - t / dur) ** 0.6, 0.05


def suck(dur=0.9):
    """into the dark: a whoosh run backwards"""
    x, p = whoosh(dur, 300, 3600, 0.3)
    return x[::-1].copy(), dur - 0.3


def tick(n_=5):
    out = np.zeros(int(0.9 * SR))
    for k in range(n_):
        m = int(0.03 * SR)
        tt = np.arange(m) / SR
        j = int(k * 0.16 * SR)
        out[j:j + m] += bandpass(noise(m), 2500, 7000) * env(m, 4, 0.004) + 0.5 * np.sin(2 * np.pi * (2200 - 150 * k) * tt) * env(m, 4, 0.008)
    return out, 0.004


def thunder(dur=2.6, far=False):
    """a crack and its rumble: a sharp noise burst, then low noise rolling away"""
    n = int(dur * SR)
    x = np.zeros(n)
    m = int(0.08 * SR)
    if not far:
        x[:m] += highpass(noise(m), 1200) * env(m, 40, 0.03) * 1.0
    r = lowpass(noise(n), 160 if far else 260, 2)
    t = np.arange(n) / SR
    roll = (0.6 + 0.4 * np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 0.7 * t)) * np.exp(-t * (1.2 if far else 1.6))
    att = np.minimum(1, t / (0.25 if far else 0.03))
    x += r / (np.abs(r).max() + 1e-9) * roll * att * (0.7 if far else 1.0)
    x /= np.abs(x).max() + 1e-9
    return x, 0.0 if not far else 0.4


def squelch(dur=0.6):
    """a foot in wet sand: a low sucking slop with a bubble on top"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = 0.9 * lowpass(noise(n), 700) * env(n, 30, 0.18)
    x += 0.7 * sweep(190 * np.exp(-t / 0.12) + 70) * env(n, 40, 0.12)
    b, _ = bubbles(0.5, 5, 250, 700)
    x[: len(b)] += 0.3 * b
    return x, 0.02


def surf(dur=2.4):
    """a wave coming in: low noise swelling and a fizz as it breaks"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sw = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    x = lowpass(noise(n), 500) * sw + 0.35 * bandpass(noise(n), 2500, 8000) * sw ** 3
    return x, dur * 0.5


def snore(dur=1.5):
    """a small friendly snore: a low rasp in, a soft whistle out"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    a = np.clip(np.sin(np.pi * np.clip(t / 0.7, 0, 1)), 0, 1)
    b = np.clip(np.sin(np.pi * np.clip((t - 0.8) / 0.65, 0, 1)), 0, 1)
    rasp = bandpass(noise(n), 180, 900) * (0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 27 * t))) * a
    return 1.4 * rasp + 0.16 * sweep(1150 - 380 * np.clip((t - 0.8) / 0.65, 0, 1)) * b, 0.35


def cards(dur=1.5, k=60):
    """a house of cards coming down: a rush of small papery slaps, thick at first, then the last few"""
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(k):
        j = int(min(dur - 0.06, rng.gamma(2.2, 0.2)) * SR)
        m = int(0.05 * SR)
        out[j:j + m] += bandpass(noise(m), rng.uniform(700, 1500), rng.uniform(3000, 6500)) * env(m, 12, 0.009) * rng.uniform(0.3, 1.0)
    return out, 0.3


def flick():
    """one card set down"""
    n = int(0.12 * SR)
    return bandpass(noise(n), 1200, 5200) * env(n, 20, 0.014), 0.002


def bells(dur=1.5, k=7):
    """the sleigh goes by: a run of shakes, up and away"""
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(k):
        add2(out, jingle(np.sin(np.pi * (i + 0.8) / (k + 0.6)), 0.4), i * dur / (k + 1.5))
    return out, 0.45 * dur


def fireball(dur=1.6):
    """it catches fire: a soft whump, then a roar that flutters"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = lowpass(noise(n), 700) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t) * np.sin(2 * np.pi * 3.7 * t)) + 0.25 * bandpass(noise(n), 1200, 4200)
    x = x * np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.7)
    return x / (np.abs(x).max() + 1e-9) + 0.8 * sweep(90 * np.exp(-t / 0.12) + 45) * env(n, 48, 0.2), 0.13


def pops(k=9, dur=1.1):
    """windows waking one after another: a run of small wooden pops, climbing"""
    out = np.zeros(int((dur + 0.3) * SR))
    for i in range(k):
        n = int(0.12 * SR)
        t = np.arange(n) / SR
        add2(out, sweep((420 + 70 * i) * np.exp(-t / 0.05) + 260) * env(n, 24, 0.03), i * dur / k)
    return out, 0.03


def firework(dur=1.5):
    """a firework far off: a short whistle up, a soft pop, a crackle"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    up = np.clip(t / 0.35, 0, 1)
    x = 0.25 * sweep(700 + 1500 * up) * np.sin(np.pi * up)
    m = int(0.35 * SR)
    b = np.zeros(n)
    b[m:] = 1.3 * lowpass(noise(n - m), 900) * env(n - m, 30, 0.14) + 0.6 * sweep(120 * np.exp(-t[: n - m] / 0.08) + 45) * env(n - m, 30, 0.16)
    for _ in range(34):
        j = int(rng.uniform(0.5, dur - 0.05) * SR)
        k = int(0.012 * SR)
        b[j:j + k] += bandpass(noise(k), 2500, 8000) * env(k, 4, 0.003) * rng.uniform(0.15, 0.5)
    return x + b, 0.355


def horn(dur=0.62):
    """a paper party horn: a reedy honk that uncurls"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 330 + 60 * np.clip(t / 0.08, 0, 1) + 7 * np.sin(2 * np.pi * 24 * t)
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    x = bandpass(saw, 350, 2600) * np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.12)
    return x, 0.06


def gong(dur=2.4):
    """a temple bell: a low strike, a long hum that beats"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for fr, a, d in [(131, 1.0, 0.9), (133, 0.6, 0.9), (262, 0.6, 0.6), (317, 0.4, 0.4), (523, 0.25, 0.22)]:
        x += a * np.sin(2 * np.pi * fr * t) * env(n, 40, d)
    return x * np.minimum(1, (dur - t) / 0.4), 0.01


def ava(dur=3.2):
    """a slab of snow on its way: a low roar that swells, with a hiss on top"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = lowpass(noise(n), 260, 2) * 2.2 + 0.5 * bandpass(noise(n), 400, 2600) * (0.8 + 0.2 * np.sin(2 * np.pi * 5 * t))
    return x / (np.abs(x).max() + 1e-9) * np.minimum(1, (t / 0.9) ** 1.4) * np.minimum(1, (dur - t) / 1.0), 0.9


def crack():
    """the weak layer giving way: a hard snap, a run of smaller ones, a whumpf under it"""
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    x = highpass(noise(n), 900) * env(n, 4, 0.018) * 1.4 + 0.9 * sweep(110 * np.exp(-t / 0.1) + 42) * env(n, 30, 0.22)
    for _ in range(16):
        j = int(rng.uniform(0.03, 0.5) * SR)
        m = int(0.012 * SR)
        x[j:j + m] += bandpass(noise(m), 900, 6000) * rng.uniform(0.2, 0.7) * env(m, 4, 0.004)
    return x, 0.004


def snowstep():
    """one careful step on dry snow: a soft creaking crunch"""
    n = int(0.34 * SR)
    t = np.arange(n) / SR
    g = np.repeat(rng.uniform(0, 1, int(n / 220) + 1) ** 2, 220)[:n]
    return bandpass(noise(n), 700, 4200) * g * np.sin(np.pi * np.clip(t / 0.34, 0, 1)) ** 0.7, 0.12


def bark(k=2):
    """a small friendly dog: two short woofs"""
    out = np.zeros(int(0.7 * SR))
    for q in range(k):
        n = int(0.17 * SR)
        t = np.arange(n) / SR
        f = 420 + 260 * np.sin(np.pi * np.clip(t / 0.15, 0, 1))
        ph = np.cumsum(f) / SR
        x = bandpass(2 * (ph % 1) - 1, 350, 2400) + 0.3 * bandpass(noise(n), 500, 3000)
        add2(out, x * np.sin(np.pi * t / 0.17) ** 0.6, q * 0.26)
    return out, 0.06


def sniff(k=4):
    out = np.zeros(int(0.9 * SR))
    for q in range(k):
        n = int(0.11 * SR)
        t = np.arange(n) / SR
        add2(out, bandpass(noise(n), 1200, 5200) * np.sin(np.pi * t / 0.11), q * 0.19)
    return out, 0.05


def callback():
    """a call and its echoes: the same three notes, farther each time"""
    out = np.zeros(int(2.2 * SR))
    for q, a in enumerate([1, 0.5, 0.25, 0.12]):
        for i, m in enumerate([79, 84]):
            add2(out, celesta(midi(m), 0.7, 0.5 * a), q * 0.42 + i * 0.13)
    return out, 0.02


peaks = {
    'ava': save('ava', ava()),
    'crack': save('crack', crack()),
    'snowstep': save('snowstep', snowstep()),
    'bark': save('bark', bark()),
    'sniff': save('sniff', sniff()),
    'echo': save('echo', callback()),
    'firework': save('firework', firework()),
    'horn': save('horn', horn()),
    'gong': save('gong', gong()),
    'fireball': save('fireball', fireball()),
    'pops': save('pops', pops()),
    'boom': save('boom', thunder(2.6)),
    'snore': save('snore', snore()),
    'cards': save('cards', cards()),
    'flick': save('flick', flick()),
    'fall': save('fall', fall(1.45)),
    'big_splash': save('big_splash', big_splash()),
    'under': save('under', whoosh(0.9, 200, 1400, 0.25, under=True)),
    'dive': save('dive', whoosh(2.2, 160, 2400, 1.0)),
    'bell': save('bell', bell()),
    'inhale': save('inhale', inhale()),
    'splash': save('splash', splash()),
    'bubbles': save('bubbles', bubbles()),
    'squeal': save('squeal', squeal()),
    'squeak': save('squeak', squeak()),
    'pop': save('pop', pop()),
    'clunk': save('clunk', clunk()),
    'sub_splash': save('sub_splash', whoosh(1.0, 150, 1100, 0.15, under=True)),
    'sonar': save('sonar', sonar()),
    'twinkle': save('twinkle', twinkle()),
    'snap': save('snap', snap()),
    'ratchet': save('ratchet', ratchet()),
    'foam': save('foam', foam()),
    'groan': save('groan', groan()),
    'thud': save('thud', thud()),
    'hiss': save('hiss', hiss()),
    'crunch': save('crunch', crunch()),
    'land': save('land', land()),
    'chatter': save('chatter', chatter()),
    'scurry': save('scurry', scurry()),
    'bloop': save('bloop', bloop()),
    'munch': save('munch', munch()),
    'sparkle': save('sparkle', sparkle()),
    'rocket': save('rocket', rocket()),
    'boing': save('boing', boing()),
    'tapestop': save('tapestop', tapestop()),
    'suck': save('suck', suck()),
    'tick': save('tick', tick()),
    'whoosh': save('whoosh', whoosh(0.8, 400, 3600, 0.45)),
    'squelch': save('squelch', squelch()),
    'surf': save('surf', surf()),
}
m = bed()
if TRY_OUT:
    TRY_OUT.mkdir(parents=True, exist_ok=True)
    wavfile.write(TRY_OUT / 'music.wav', SR, (m * 32767).astype(np.int16))
    print(f'music {len(m) / SR:.1f} s at {BPM:.1f} bpm -> {TRY_OUT}')
    sys.exit(0)
wavfile.write(pub / 'music.wav', SR, (m * 32767).astype(np.int16))

E = lambda name, when, gain, fade=0.1, trim=None: [f'{name}.wav', when, round(peaks[name], 3), gain, trim, fade]
events = [
    E('snore', 'notice-0.5', -15, 0.3),         # the mountain is asleep
    E('squeak', 'whispering-0.1', -16),
    E('pop', 'Like+0.0', -13),                  # the early ask
    E('bell', 'subscribe+0.05', -19, 0.3),
    E('groan', 'lets-0.1', -17, 0.3),           # one eye opens
    E('bloop', 'push-0.1', -14),                # the feather
    E('clunk', 'hundred+0.0', -16),             # the puck barely moves
    E('dive', 'jet+0.3', -14, 0.3),             # the jet goes over
    E('snowstep', 'down+0.15', -13),
    E('twinkle', 'cake-0.1', -18),
    E('munch', 'sugar-0.1', -15, 0.3),          # it crumbles
    E('snowstep', 'steps+0.2', -11),
    E('crack', 'Crack-0.02', -9),
    E('ava', 'loose-0.3', -13, 0.5),
    E('clunk', 'victim-0.1', -14),              # a spotlight
    E('clunk', 'friend-0.1', -15),
    E('ava', 'Nope+0.4', -11, 0.5),             # right behind him
    E('thud', 'stops-0.1', -11),
    E('tick', 'ticking-0.3', -15),
    E('cards', 'half+0.0', -16, 0.3),           # seven of ten turn over
    E('pop', 'beacon+0.0', -14),
    E('pop', 'probe+0.0', -14),
    E('pop', 'shovel+0.0', -14),
    E('bark', 'nose+0.15', -12),
    E('sniff', 'smell-0.3', -13),
    E('echo', 'echo-0.45', -13, 0.3),
    E('crack', 'step+0.12', -12),               # the marmot
]
sound = {
    '_about': 'The mix for scripts/mix.py (made by scripts/local/make_sound_scream.py: edit there and re-run). Each event: [file in public/<film>/sfx/, when its peak lands (a word, so a new take moves it), the peak\'s offset in the file, gain dB, trim, fade-out s].',
    'end': 'last+1.7',
    'music': 'music.wav',
    'bed_under': 17.5,  # the brain film's level (its round 18)
    'fx_voice_lufs': -24.9,  # the effects' gains are set against a voice at -24.9 LUFS; mix.py moves them with the voice
    'voice_eq': 'highpass=f=70',  # Kokoro is left as it speaks (the old lift was tuned to Piper)
    'lufs': -14,
    'ceiling_db': -2.0,
    'events': events,
}
(ROOT / 'src' / 'films' / film / 'sound.json').write_text(json.dumps(sound, indent=1))
print(f'music {len(m) / SR:.1f} s at {BPM:.1f} bpm (bar {BAR:.3f} s, origin {ORIGIN:.2f}), {len(peaks)} effects, {len(events)} events ({len(events) / END * 60:.1f} a minute) -> {pub}')

"""The Earth film's music bed and effects, made in code (the channel's sound: no paid service, no licence question).
Writes public/earth/music.wav, public/earth/sfx/*.wav and src/films/earth/sound.json. Copied from make_sound_jup.py
with its sections and events moved to the new words.

python scripts/local/make_sound_earth.py

The sections here: the mysterious pad and bells for the hook and the deepest hole; the bright marimba tune at the North
Pole (Otto wants to go, Mabel drills, he jumps); the pizzicato through the crust and the hot mantle; falling arpeggios
into the core; almost nothing at the centre (weightless); the bright major when he rises at the South Pole.

The bed (PILES.md, yours: the channel's own instruments, marimba, pizzicato, celesta, a soft pad) follows Otto down:
a mysterious D minor pad with bells over the planet, the bright marimba tune as Mabel parks and he drops, a tense
pizzicato ostinato in the clouds, winds and storm, falling arpeggios as it gets thick and hot, almost nothing in the dark
liquid, and the bright major when the dark starts to shine. Bar lines land on the first "Otto" and on the second
"Then". The effects: one per story action, placed on words.
"""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt


SR = 48000
ROOT = Path(__file__).resolve().parents[2]
film = 'earth'
pub = ROOT / 'public' / film
(pub / 'sfx').mkdir(parents=True, exist_ok=True)
words = json.loads((ROOT / 'src' / 'films' / film / 'words.json').read_text())
END = words[-1]['e'] + 0.45
rng = np.random.default_rng(11)


def word(w, n=0, end=False):
    hits = [x for x in words if x['w'] == w]
    return hits[n]['e' if end else 's']


T_TRY = word('Otto')
T_PRESS = word('Within')
T_SINK = word('Thirteen')
T_STILL = word('Then')
T_LIFE = word('Thirty-eight')
T_FULL = word('home')
n_bars = max(1, round((T_LIFE - T_TRY) / (240 / 108)))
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


# ---------------------------------------------------------------- the bed
def section(t):
    if t < T_TRY - 0.01:
        return 'deep'
    if t < T_PRESS - BAR / 2:
        return 'surface'
    if t < T_SINK - BAR / 2:
        return 'press'
    if t < T_STILL - BAR / 2:
        return 'sink'
    if t < T_LIFE - 0.01:
        return 'still'
    return 'life'


def bed():
    length = END + 12
    buf = np.zeros((int(length * SR), 2))
    surface_ch = [(53, [65, 69, 72]), (50, [62, 65, 69]), (46, [62, 65, 70]), (48, [64, 67, 72])]  # F Dm Bb C
    surface_tune = [
        [72, None, 77, 76, 72, None, 69, 72],
        [74, 77, None, 74, 69, None, 72, 74],
        [74, None, 70, 74, 77, 79, 77, None],
        [76, None, 72, 76, 79, None, 76, 79],
    ]
    deep_ch = [(50, [62, 65, 69]), (46, [62, 65, 70]), (43, [62, 67, 70]), (45, [61, 64, 69])]  # Dm Bb Gm A
    deep_bell = [[86, None, 81, None], [86, None, 82, None], [82, None, 79, None], [85, None, 81, None]]
    life_ch = [(53, [65, 69, 72]), (52, [64, 67, 72]), (50, [62, 65, 69]), (46, [62, 65, 70])]  # F C/E Dm Bb
    t = ORIGIN
    k = 0
    while t < length:
        sec = section(max(0.0, t + 0.01))
        if sec in ('surface', 'sink', 'press'):
            root, ch = surface_ch[k % 4]
        elif sec == 'life':
            root, ch = life_ch[k % 4]
        else:
            root, ch = deep_ch[k % 4]
        if sec == 'surface':
            add(buf, pluck(midi(root - 12), 0.6, 0.55), t, -0.15)
            add(buf, pluck(midi(root - 5), 0.5, 0.42), t + 2 * BEAT, -0.15)
            add(buf, pluck(midi(root), 0.25, 0.25), t + 3.5 * BEAT, -0.15)
            for b in (1.5, 3.5):
                for m in ch:
                    add(buf, marimba(midi(m), 0.4, 0.09), t + b * BEAT, 0.25)
            for i, m in enumerate(surface_tune[k % 4]):
                if m is not None:
                    add(buf, marimba(midi(m), 0.55, 0.32 if i % 2 == 0 else 0.24), t + i * BEAT / 2, 0.1)
                    add(buf, marimba(midi(m + 12), 0.2, 0.05), t + i * BEAT / 2 + 0.003, 0.1)
            add(buf, pad([m - 12 for m in ch], BAR, 0.05), t)
            for i in range(8):
                add(buf, shaker(0.05 if i % 2 == 0 else 0.085), t + i * BEAT / 2, 0.45)
            for b in (1, 3):
                add(buf, woodblock(0.12), t + b * BEAT, -0.4)
        elif sec == 'sink':
            # the tune falls: a falling arpeggio an octave down, the shaker thinning, the pad growing
            add(buf, pluck(midi(root - 12), 0.9, 0.5), t, -0.15)
            for i, m in enumerate(sorted(ch, reverse=True) * 2 + [ch[0] - 12, ch[1] - 12]):
                add(buf, marimba(midi(m - 12 * (i // 3)), 0.7, 0.26 - 0.02 * i), t + i * BEAT / 2, 0.1)
            add(buf, pad([m - 12 for m in ch], BAR, 0.075), t)
            for i in range(4):
                add(buf, shaker(0.04), t + (i + 0.5) * BEAT, 0.45)
        elif sec in ('deep', 'press', 'still'):
            add(buf, pad([root - 12, root - 5], BAR, 0.045, bright=0.1), t)  # the drone: root and fifth, low
            add(buf, pad([m - 12 for m in ch], BAR, 0.07 if sec != 'still' else 0.06, trem=0.55 if sec == 'press' else 0.0), t)
            if sec == 'press':
                # the pressure: a pizzicato ostinato in eighths on the root, a drum on every beat
                for i in range(8):
                    add(buf, pluck(midi(root - 12), 0.28, 0.4 if i % 2 == 0 else 0.3), t + i * BEAT / 2, -0.15)
                for b in range(4):
                    add(buf, thump(0.5), t + b * BEAT, 0.0)
            else:
                add(buf, pluck(midi(root - 12), 0.9, 0.45), t, -0.15)
                add(buf, thump(0.45), t, 0.0)
                add(buf, thump(0.3), t + 2 * BEAT, 0.0)
                bell = deep_bell[k % 4] if sec == 'deep' else [deep_bell[k % 4][0], None, None, None]
                for i, m in enumerate(bell):
                    if m is not None:
                        add(buf, celesta(midi(m), 1.6, 0.2), t + i * BEAT, 0.3 - 0.6 * (i % 2))
                for i in range(4):
                    add(buf, shaker(0.03), t + (i + 0.5) * BEAT, 0.45)
        else:  # life: bright, with the celesta and the marimba together, building to the end
            j = int(round((t - T_LIFE) / BAR))
            add(buf, pluck(midi(root - 12), 0.6, 0.55), t, -0.15)
            add(buf, pluck(midi(root - 5), 0.5, 0.42), t + 2 * BEAT, -0.15)
            arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[2], ch[1]]
            for i, m in enumerate(arp):
                add(buf, marimba(midi(m), 0.5, 0.26 if i % 2 == 0 else 0.2), t + i * BEAT / 2, 0.1)
                if j >= 2 and i % 2 == 0:
                    add(buf, celesta(midi(m + 12), 1.0, 0.12), t + i * BEAT / 2 + 0.004, -0.2)
            add(buf, pad([m - 12 for m in ch], BAR, 0.06), t)
            for i in range(8):
                add(buf, shaker(0.05 if i % 2 == 0 else 0.085), t + i * BEAT / 2, 0.45)
            for b in (1, 3):
                add(buf, woodblock(0.1), t + b * BEAT, -0.4)
            if j >= 4:
                add(buf, thump(0.35), t, 0.0)
                add(buf, thump(0.35), t + 2 * BEAT, 0.0)
        t += BAR
        k += 1
    # the last chord rings out on "home"
    for m in [53, 65, 69, 72, 77]:
        add(buf, celesta(midi(m + 12), 2.5, 0.12), T_FULL, 0.0)
        add(buf, marimba(midi(m), 1.0, 0.12), T_FULL, 0.0)
    # the deep end of the bed: the sink and the dark are low-passed (under water, far down)
    lp = np.array([1.0 if section(i / SR) in ('surface', 'life') else 0.0 for i in range(0, buf.shape[0], 480)])
    lp = np.convolve(lp, np.ones(40) / 40, mode='same')
    k_ = np.repeat(lp, 480)[: buf.shape[0]]
    dark = np.stack([lowpass(buf[:, c], 1500) for c in range(2)], axis=1)
    buf = buf * k_[:, None] + dark * (1 - k_[:, None]) * 1.25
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


peaks = {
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
}
m = bed()
wavfile.write(pub / 'music.wav', SR, (m * 32767).astype(np.int16))

E = lambda name, when, gain, fade=0.1, trim=None: [f'{name}.wav', when, round(peaks[name], 3), gain, trim, fade]
events = [
    E('whoosh', 'jumped+0.1', -13),            # Otto drops into the hole
    E('fall', 'hole+0.1', -15),                # the whistle down
    E('twinkle', 'thirty-eight+0.1', -16, 0.3),  # 38 MIN pops up
    E('thud', 'twelve+0.1', -10),              # the deepest hole: 12 km
    E('hiss', 'hot+0.0', -14, 0.3),            # too hot: steam
    E('rocket', 'drills+0.0', -12, 0.3),       # Mabel's ship drilling
    E('twinkle', 'South+0.05', -16, 0.3),      # 12,742 km pops up
    E('suck', 'pumps+0.1', -12),               # the air pumped out
    E('clunk', 'jumps-0.05', -11),             # the pod lets go
    E('fall', 'jumps+0.3', -15),               # ...and drops
    E('whoosh', 'already+0.0', -12),           # faster than a jet
    E('groan', 'flows+0.0', -12),              # stone that flows
    E('bubbles', 'plunges+0.1', -13),          # into the liquid iron
    E('rocket', 'going+0.0', -14, 0.3),        # 25,000 km an hour
    E('sparkle', 'arrives+0.0', -13, 0.4),     # the centre
    E('boing', 'every+0.0', -12),              # pulled from every side
    E('whoosh', 'shoots+0.0', -12),            # shoots past it
    E('tapestop', 'slowing+0.0', -12),         # slowing down
    E('pop', 'rises+0.3', -13),                # out of the ice
    E('squeak', 'stops+0.0', -13),             # stops at the top
    E('pop', 'surprised+0.1', -13),            # the scientist
    E('fall', 'falls+0.2', -15),               # falls back
    E('fall', 'fall#2+0.1', -15),              # and home again
]
sound = {
    '_about': 'The mix for scripts/mix.py (made by scripts/local/make_sound_earth.py: edit there and re-run). Each event: [file in public/<film>/sfx/, when its peak lands (a word, so a new take moves it), the peak\'s offset in the file, gain dB, trim, fade-out s].',
    'end': 'last+0.45',
    'music': 'music.wav',
    'bed_under': 17.5,  # the brain film's level (its round 18)
    'fx_voice_lufs': -24.9,  # the effects' gains are set against a voice at -24.9 LUFS; mix.py moves them with the voice
    'voice_eq': 'highpass=f=80,bass=g=1.5:f=150:w=0.7,highshelf=g=2:f=6000:w=0.7',
    'lufs': -14,
    'ceiling_db': -2.0,
    'events': events,
}
(ROOT / 'src' / 'films' / film / 'sound.json').write_text(json.dumps(sound, indent=1))
print(f'music {len(m) / SR:.1f} s at {BPM:.1f} bpm (bar {BAR:.3f} s, origin {ORIGIN:.2f}), {len(peaks)} effects, {len(events)} events ({len(events) / END * 60:.1f} a minute) -> {pub}')

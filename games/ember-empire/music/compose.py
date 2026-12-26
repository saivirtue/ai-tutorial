"""餘燼帝國的配樂：譜寫在這裡，用樂器取樣演奏，輸出到 ../snd/。

需要：fluidsynth、ffmpeg、apt 套件 musescore-general-soundfont-lossless、pip 的 mido numpy scipy
用法：python3 compose.py [曲名...]     不給曲名就全部重做

所有會循環的層都是同一個速度、從同一拍開始，遊戲裡可以隨時疊上去或拿掉。
"""
import os, random, subprocess, sys, tempfile
import mido, numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'snd')
BPM, SR, TPB = 100, 48000, 480  # 100 拍配 48000：每小節剛好是演奏器 64 格區塊的倍數，循環才接得起來
BEAT = 60 / BPM
PAD = 0.15  # 檔案頭尾多留一小段，循環點放在裡面，mp3 的空白就不會被聽到

# 刻意不用弓弦樂：拉長音的弦配小調會變得淒涼，不像帝國
XYLO, MARIMBA, BELLS, CELESTA, HARP, TIMPANI, PIZZ = 13, 12, 14, 8, 46, 47, 45
LUTE, LUTE2, RECORDER, PANFLUTE, CLARINET, BASSOON, OBOE = 25, 24, 74, 75, 71, 70, 68
HORN, TRUMPET, TROMBONE, TUBA, CHOIR, TAIKO, TOM = 60, 56, 57, 58, 52, 116, 117
PERC = 127  # 打擊樂組，寫進第 10 聲道
SNARE, CLAP, TAMB, CYM, WOOD, WOOD2, SHAKER, CONGA, CONGA2, LOWCONGA, RIM = 38, 39, 54, 49, 76, 77, 82, 62, 63, 64, 37

N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def p(s):
    """'F#4' -> 66"""
    return N[s[0]] + (s[1] == '#') - (s[1] == 'b') + 12 * (int(s[-1]) + 1)

CH = {'Dm': 'D F A', 'Bb': 'Bb D F', 'F': 'F A C', 'C': 'C E G', 'Gm': 'G Bb D', 'A': 'A C# E', 'Eb': 'Eb G Bb', 'Cm': 'C Eb G', 'D': 'D F# A', 'G': 'G B D'}
def tones(c): return [p(x + '4') % 12 for x in CH[c].split()]
def voice(c, lo, n=3):
    """從 lo 往上取 n 個和弦音"""
    t = tones(c); return [m for m in range(lo, lo + 40) if m % 12 in t][:n]
def root(c, lo): return next(m for m in range(lo, lo + 12) if m % 12 == tones(c)[0])

class Song:
    def __init__(self, seed=1): self.tr = {}; self.anvil = []; self.r = random.Random(seed)
    def n(self, prog, beat, m, dur, vel, pan=64, loose=.012):
        t = max(0, beat + self.r.gauss(0, loose)); v = int(min(120, max(8, vel + self.r.gauss(0, 4))))
        self.tr.setdefault((prog, pan), []).append((t, m, dur, v))
    def tune(self, prog, bar, text, vel, up=0, pan=64, leg=.97):
        b = bar * 4
        for w in [text.replace('|', ' ').split()]:
            for a, d in zip(w[::2], w[1::2]):
                if a != '-': self.n(prog, b, p(a) + up, float(d) * leg, vel + (6 if b % 4 == 0 else 0), pan)
                b += float(d)
        assert (b - bar * 4) % 4 == 0, '小節沒對齊'
    def midi(self, path, reps, beats):
        f = mido.MidiFile(ticks_per_beat=TPB); t0 = mido.MidiTrack(); t0.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM))); f.tracks.append(t0)
        assert len(self.tr) <= 15, '聲道不夠'
        i = 0
        for (prog, pan), L in self.tr.items():
            c = 9 if prog == PERC else (i := i + 1) - 1 + (i > 9); ev = [(0, 0, mido.Message('program_change', channel=c, program=0 if prog == PERC else prog)), (0, 0, mido.Message('control_change', channel=c, control=10, value=pan))]
            full = []   # 同一個音再彈時，前一次要先收掉，不然會把新的一起關掉
            for m in {x[1] for x in L}:
                R = sorted((t + k * beats, m, d, v) for k in range(reps) for t, q, d, v in L if q == m)
                full += [(t, m, min(d, R[i_ + 1][0] - t - .02) if i_ + 1 < len(R) else d, v) for i_, (t, m, d, v) in enumerate(R)]
            for t, m, d, v in full:
                a = int(round(t * TPB)); ev += [(a, 2, mido.Message('note_on', channel=c, note=m, velocity=v)), (a + max(8, int(d * TPB)), 1, mido.Message('note_off', channel=c, note=m))]
            ev.sort(key=lambda e: e[:2]); tr = mido.MidiTrack(); now = 0
            for t, _, m in ev: tr.append(m.copy(time=t - now)); now = t
            f.tracks.append(tr)
        f.save(path)

def hall(sec, seed=7):
    """像石造大廳的殘響：衰減的雜訊，越後面高音越少"""
    g = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
    for lo, hi, rt in [(150, 700, sec * .9), (700, 2500, sec * .7), (2500, 7000, sec * .35)]:
        ir += sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), g.normal(size=(n, 2)), axis=0) * (10 ** (-3 * t / rt))[:, None]
    ir[:int(.018 * SR)] = 0; return ir / np.sqrt((ir ** 2).sum(0))

def lufs(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[1]
    return float(e.split('I:')[1].split()[0]), float(e.split('Peak:')[1].split()[0])

def render(name, song, bars, loud, loop=True, wet=.28, mono=False, tail=0):
    d = tempfile.mkdtemp(); beats = bars * 4; L = beats * BEAT; mid, wav = d + '/a.mid', d + '/a.wav'
    song.midi(mid, 3 if loop else 1, beats)
    subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.35', '-r', str(SR), '-o', 'synth.polyphony=512', '-F', wav, SF, mid], check=True, capture_output=True)
    x = wavfile.read(wav)[1].astype(float) / 32768; assert abs(x).max() < .99, name + ' 取樣輸出爆音'
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{OUT}/anvil0.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout; a = np.frombuffer(a, np.float32)
    for k in range(3 if loop else 1):   # 真的打鐵聲，用遊戲裡同一個取樣
        for b, g, r in song.anvil:
            q = int((b + k * beats) * BEAT * SR); y = np.interp(np.arange(0, len(a), r), np.arange(len(a)), a)[:max(0, len(x) - q)]; x[q:q + len(y)] += g * y[:, None] * [.75, 1]
    x = x + wet * fftconvolve(x, hall(2.6), axes=0)[:len(x)]
    x = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), x, axis=0)
    if loop: a = int(round((L - PAD) * SR)); x = x[a:a + int(round((L + 2 * PAD) * SR))]   # 取第二輪，前一輪的尾音自然在裡面
    else: n = int((L + tail) * SR); x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]; k = int(min(1.5, tail * .8) * SR); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    if mono: x = x.mean(1, keepdims=True)
    wavfile.write(wav, SR, x.astype(np.float32)); i, _ = lufs(wav); x *= 10 ** ((loud - i) / 20); pk = abs(x).max()
    if pk > .8: x = np.where(abs(x) > .6, np.sign(x) * (.6 + .25 * np.tanh((abs(x) - .6) / .25)), x)   # 只磨圓最尖的鼓點
    wavfile.write(wav, SR, x.astype(np.float32)); o = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k' if mono else '112k', o], check=True)
    i, q = lufs(o); print(f'{name:9} {len(x)/SR:6.2f} 秒  循環 {L if loop else 0:5.1f}  {i:6.1f} LUFS  峰值 {q:5.1f} dB  {os.path.getsize(o)//1024} KB')

# ---- 主題 ----
PA = 'D G C D Bb C G D'.split()   # 鐵與火
PB = 'D D C G D Bb C D'.split()   # 戰鼓與號角，全遊戲的主旋律
OA = 'D D C D G D C D'.split()    # 部落火堆
OB = 'Bb C D D Bb C G D'.split()
BA = 'Dm G Dm G Dm C G Dm'.split()  # 骨頭舞
BB = 'F C G Dm F C A Dm'.split()
FORGE = 'D4 .5 E4 .5 F#4 .5 A4 .5 D5 1 A4 1 | B4 1 G4 .5 A4 .5 B4 2 | C5 1 G4 .5 A4 .5 C5 1 E5 1 | D5 2 A4 2 | D5 1 Bb4 .5 C5 .5 D5 2 | E5 1 C5 .5 D5 .5 E5 2 | D5 1 B4 1 G4 1 B4 1 | D5 4'
EMPIRE = 'D4 1 A4 1.5 G4 .5 A4 1 | F#4 1 D4 1 A4 2 | G4 1.5 E4 .5 C5 1 G4 1 | B4 1.5 A4 .5 G4 2 | D4 1 A4 1.5 G4 .5 A4 1 | D5 2 C5 1 Bb4 1 | E5 1.5 D5 .5 C5 1 E5 1 | D5 4'
TRIBE = 'A4 .5 B4 .5 D5 1 B4 .5 A4 .5 F#4 1 | A4 1 E4 .5 F#4 .5 D4 2 | G4 .5 A4 .5 C5 1 A4 .5 G4 .5 E4 1 | F#4 1.5 E4 .5 D4 2 | B4 .5 D5 .5 E5 1 D5 .5 B4 .5 G4 1 | A4 1 B4 .5 A4 .5 F#4 2 | G4 .5 A4 .5 C5 .5 D5 .5 E5 1 C5 1 | D5 4'
TRIBE2 = 'D5 1 F5 .5 D5 .5 Bb4 2 | C5 1 E5 .5 C5 .5 G4 2 | A4 .5 B4 .5 D5 1 A4 .5 F#4 .5 D4 1 | A4 3 A4 .5 C5 .5 | D5 1 F5 .5 D5 .5 Bb4 2 | E5 1 G5 .5 E5 .5 C5 2 | D5 .5 E5 .5 D5 1 B4 1 G4 1 | A4 1 F#4 .5 E4 .5 D4 2'
BONE = 'D5 .5 A4 .5 D5 .5 F5 .5 E5 .5 D5 .5 A4 1 | B4 .5 G4 .5 B4 .5 D5 .5 B4 1 G4 1 | D5 .5 A4 .5 D5 .5 F5 .5 A5 1 F5 1 | G5 .5 F5 .5 D5 .5 B4 .5 D5 2 | F5 .5 E5 .5 D5 .5 A4 .5 D5 1 F5 1 | E5 .5 D5 .5 C5 .5 G4 .5 C5 1 E5 1 | D5 .5 B4 .5 G4 .5 B4 .5 D5 .5 F5 .5 E5 1 | D5 1 - .5 A4 .5 D5 1 - 1'
BONE2 = 'A4 1.5 C5 .5 F5 1 C5 1 | G4 1.5 C5 .5 E5 1 C5 1 | B4 1 D5 1 G5 1 D5 1 | F5 1.5 E5 .5 D5 2 | F5 1 C5 1 A4 1 C5 1 | E5 1 C5 1 G4 1 E5 1 | C#5 1 E5 1 A5 1 G5 .5 E5 .5 | D5 1 A4 1 D5 2'
def part(T, a, b): return '|'.join(T.split('|')[a:b])
def low(c): r = root(c, 38); return r - 12 if r > 40 else r

# ---- 節奏組 ----
def beat_forge(s, b, i, c, full=1):
    s.anvil += [(b + 1, .085, 1), (b + 3, .085, 1)] + ([(b + 3.5, .04, 1.12)] if i % 2 else [])
    r = root(c, 38); s.n(TAIKO, b, 43, 1, 88, 60); s.n(TAIKO, b + 1.5, 48, .5, 58, 60); s.n(TAIKO, b + 2, 45, 1, 74, 60)
    if full:
        v = voice(c, 50, 4)
        for k, j in enumerate([0, 2, 1, 2, 3, 2, 1, 2]): s.n(LUTE2, b + k * .5, v[j], .5, 62 if k % 4 == 0 else 48, 86)
        s.n(PIZZ, b, r, .6, 86); s.n(PIZZ, b + 1.5, r, .4, 70); s.n(PIZZ, b + 2, r + 7, .6, 76)
def beat_tribe(s, b, i, c, v=1.0):
    for k, n, q in ((0, LOWCONGA, 100), (.75, CONGA2, 62), (1, CONGA, 70), (1.5, LOWCONGA, 92), (2, CONGA2, 60), (2.5, LOWCONGA, 84), (3, CONGA, 78), (3.5, CONGA2, 66), (3.75, CONGA2, 54)): s.n(PERC, b + k, n, .2, q * v)
    for k in range(8): s.n(PERC, b + k * .5, SHAKER, .1, 46 if k % 2 else 32)
    s.n(TAIKO, b, 44, 1, 96 * v, 60); s.n(TAIKO, b + 2.5, 48, .5, 74 * v, 60)
def beat_bone(s, b, i, c, v=1.0):
    for k, n, q in ((0, WOOD2, 84), (.5, WOOD, 54), (1, WOOD, 72), (1.75, WOOD, 50), (2, WOOD2, 78), (2.5, WOOD, 60), (3, WOOD, 74), (3.5, WOOD2, 56)): s.n(PERC, b + k, n, .1, q * v)
    if i % 4 == 3:
        for k in range(6): s.n(PERC, b + 2.5 + k * .25, RIM, .1, 48 + 6 * k)
    r = root(c, 38); s.n(PIZZ, b, r, .5, 88); s.n(PIZZ, b + 1, r + 7, .4, 62); s.n(PIZZ, b + 2, r + 12, .4, 78); s.n(PIZZ, b + 3, r + 7, .4, 64)
def beat_war(s, b, i, c):
    for k, v in ((0, 112), (.75, 66), (1.5, 88), (2, 96), (3, 74), (3.5, 84)): s.n(TAIKO, b + k, 45 if v > 90 else 52, .5, v, 60)
    r = root(c, 38); s.n(TIMPANI, b, r, 1, 84); s.n(TIMPANI, b + 2.5, r, .5, 62); s.n(TIMPANI, b + 3.5, r, .4, 68)
    if i % 4 == 3:
        for k in range(8): s.n(TOM, b + 2 + k * .25, 60 - k, .2, 60 + 6 * k, 50)
def snare(s, b, v=1.0):
    for k, q in ((0, 88), (.5, 52), (.75, 56), (1, 80), (1.5, 58), (2, 88), (2.5, 56), (3, 80), (3.25, 54), (3.5, 64), (3.75, 60)): s.n(PERC, b + k, SNARE, .1, q * v, 76)
def stabs(s, b, c, v=62, inst=TROMBONE, pat=((0, 1.3), (1.5, .4), (2, 1.8))):
    for m in voice(c, 45):
        for k, d in pat: s.n(inst, b + k, m, d, v - 8 * (d < .5), 84)
    s.n(TUBA, b, low(c), 1.8, v + 10); s.n(TUBA, b + 2, low(c), 1.6, v + 4)
def chant(s, b, c, v=92):   # 低沉的齊聲短喝，不拉長音
    r = root(c, 45)
    for m in (r, r + 7):
        for k, d in ((0, .8), (1.5, .4), (2, 1.2)): s.n(CHOIR, b + k, m, d, v, 44)

# ---- 陣營曲：day 平時、grow 據點變多時疊上、war 和這個陣營交戰 ----
PROG = {'keep': PA + PA + PB + PA, 'orc': OA + OA + OB + OA, 'bone': BA + BA + BB + BA}
def day(f):
    s = Song(1 + len(f))
    for i, c in enumerate(PROG[f]):
        b = i * 4; rest = i >= 24
        if f == 'keep': beat_forge(s, b, i, c)
        if f == 'orc':
            beat_tribe(s, b, i, c, .85); r = root(c, 38)
            for k in (0, 1.5, 2): s.n(BASSOON, b + k, r, .5, 62, 84)
            for k, j in enumerate([0, 1, 2, 1]): s.n(MARIMBA, b + k + .5, voice(c, 50, 3)[j], .4, 50, 40)
            if 8 <= i < 24:
                for k in (1, 3): s.n(PERC, b + k, CLAP, .1, 72)
        if f == 'bone':
            beat_bone(s, b, i, c); v = voice(c, 57, 4)
            for k, j in enumerate([0, 2, 1, 3, 2, 3, 1, 2]): s.n(MARIMBA, b + k * .5, v[j], .4, 54 if k % 2 else 64, 84)
    if f == 'keep':
        s.tune(LUTE, 0, FORGE, 112, 0, 54); s.tune(LUTE, 8, FORGE, 108, 0, 54); s.tune(RECORDER, 8, FORGE, 62, 12, 74); s.tune(LUTE, 16, EMPIRE, 110, 0, 54); s.tune(RECORDER, 16, EMPIRE, 58, 12, 74)
        s.tune(LUTE, 24, part(FORGE, 0, 2) + '| - 4 | - 2 D5 .5 A4 .5 F#4 1 |' + part(FORGE, 4, 6) + '| - 4 | D4 .5 E4 .5 F#4 .5 A4 .5 D5 2', 104, 0, 54)
    if f == 'orc':
        s.tune(PANFLUTE, 0, TRIBE, 88, 0, 70); s.tune(PANFLUTE, 8, TRIBE, 88, 0, 70); s.tune(RECORDER, 8, TRIBE, 56, 12, 50); s.tune(PANFLUTE, 16, TRIBE2, 90, 0, 70)
        s.tune(PANFLUTE, 24, part(TRIBE, 0, 1) + '| - 4 |' + part(TRIBE, 2, 3) + '| - 4 |' + part(TRIBE, 4, 5) + '| - 4 |' + part(TRIBE, 6, 8), 82, 0, 70)
    if f == 'bone':
        s.tune(XYLO, 0, BONE, 76, 0, 50, .5); s.tune(XYLO, 8, BONE, 76, 0, 50, .5); s.tune(CLARINET, 8, BONE, 62, -12, 72, .7); s.tune(CLARINET, 16, BONE2, 78, 0, 72, .85); s.tune(CELESTA, 16, BONE2, 50, 12, 40, .6)
        s.tune(BASSOON, 24, part(BONE, 0, 2) + '| - 4 | - 4 |' + part(BONE, 4, 6) + '| - 4 | - 4', 82, -12, 80, .6); s.tune(XYLO, 26, part(BONE, 2, 4), 70, 0, 50, .5); s.tune(XYLO, 30, part(BONE, 6, 8), 70, 0, 50, .5)
    return s, 32
def grow(f):
    s = Song(20 + len(f)); P = PROG[f]
    for i, c in enumerate(P):
        b = i * 4
        if f == 'keep':
            if i >= 8: stabs(s, b, c, 56 if i < 24 else 50)
            if i >= 16 and i < 24: snare(s, b, .8); s.n(TIMPANI, b, root(c, 38), 1, 70); s.n(TIMPANI, b + 2.5, root(c, 38), .5, 54)
        if f == 'orc':
            chant(s, b, c, 84 if i % 2 == 0 or i >= 16 else 70)
            for k in (0, 1.5, 2): s.n(TUBA, b + k, low(c), .7, 58)
            if i >= 8: s.n(PERC, b + 1, TAMB, .1, 50); s.n(PERC, b + 3, TAMB, .1, 54)
        if f == 'bone':
            for m in voice(c, 48):
                for k in (.5, 1.5, 2.5, 3.5): s.n(BASSOON if m < 53 else CLARINET, b + k, m, .25, 56, 84)
            s.n(TUBA, b, low(c), .6, 58); s.n(TUBA, b + 2, low(c), .6, 52)
            if i % 2 == 0: s.n(BELLS, b, root(c, 62), 2, 44, 92)
    if f == 'keep':
        s.tune(HORN, 0, '- 4 | - 2 D4 1 G4 1 | E4 3 - 1 | - 2 A4 1 D4 1 | F4 3 - 1 | - 2 G4 1 E4 1 | D4 3 - 1 | F#4 1 A4 1 D5 2', 66, 0, 46)
        s.tune(HORN, 8, 'F#4 2 A4 2 | G4 2 D4 2 | E4 2 G4 2 | F#4 3 A4 1 | F4 2 D4 2 | G4 2 E4 2 | D4 2 G4 2 | F#4 4', 70, 0, 46)
        s.tune(HORN, 16, EMPIRE, 90, 0, 46); s.tune(TRUMPET, 20, part(EMPIRE, 4, 8), 70, 0, 60); s.tune(HORN, 24, '- 2 D4 .5 D4 .5 A4 1 | G4 4 | - 2 C4 .5 C4 .5 G4 1 | A4 4 | - 2 D4 .5 D4 .5 F4 1 | G4 4 | - 2 D4 .5 D4 .5 G4 1 | A4 4', 74, 0, 46)
    if f == 'orc': s.tune(CHOIR, 16, TRIBE2, 88, -12, 50); s.tune(TROMBONE, 8, TRIBE, 60, -12, 60, .8)
    if f == 'bone': s.tune(HORN, 16, BONE2, 66, -12, 46); s.tune(BASSOON, 8, BONE, 66, -24, 60, .6)
    return s, 32
def war(f):
    s = Song(30 + len(f)); P = {'keep': PB + PB + PA + PB, 'orc': OA + OA + OB + OB, 'bone': BA + BA + BB + BB}[f]
    for i, c in enumerate(P):
        b = i * 4; beat_war(s, b, i, c)
        if f == 'keep': snare(s, b); stabs(s, b, c, 60)
        if f == 'orc': beat_tribe(s, b, i, c, .9); chant(s, b, c, 104); stabs(s, b, c, 56, pat=((0, .7), (.75, .4), (1.5, .4), (2, 1)))
        if f == 'bone':
            beat_bone(s, b, i, c); stabs(s, b, c, 52, pat=((0, .4), (1.5, .4), (3, .4)))
            for k in range(8): s.n(MARIMBA, b + k * .5, voice(c, 45, 4)[[0, 0, 2, 0, 1, 0, 3, 2][k]], .3, 74, 84)
        if i % 8 == 0: s.n(PERC, b, CYM, 3, 78)
    if f == 'keep': s.tune(HORN, 0, EMPIRE, 96, 0, 46); s.tune(HORN, 8, EMPIRE, 92, 0, 46); s.tune(TRUMPET, 8, EMPIRE, 84, 0, 60); s.tune(TRUMPET, 16, FORGE, 84, 0, 60); s.tune(HORN, 24, EMPIRE, 96, 0, 46); s.tune(TRUMPET, 24, EMPIRE, 74, 12, 60)
    if f == 'orc': s.tune(TROMBONE, 0, TRIBE, 78, -12, 56, .8); s.tune(TROMBONE, 8, TRIBE, 78, -12, 56, .8); s.tune(PANFLUTE, 8, TRIBE, 96, 0, 72); s.tune(HORN, 16, TRIBE2, 86, -12, 46); s.tune(PANFLUTE, 24, TRIBE2, 96, 0, 72); s.tune(HORN, 24, TRIBE2, 80, -12, 46)
    if f == 'bone': s.tune(XYLO, 0, BONE, 92, 0, 50, .5); s.tune(BASSOON, 0, BONE, 80, -24, 70, .6); s.tune(XYLO, 8, BONE, 92, 0, 50, .5); s.tune(TRUMPET, 8, BONE, 62, -12, 60, .6); s.tune(HORN, 16, BONE2, 84, -12, 46); s.tune(XYLO, 16, BONE2, 84, 0, 50, .5); s.tune(TRUMPET, 24, BONE2, 74, 0, 60, .8); s.tune(XYLO, 24, BONE2, 84, 0, 50, .5)
    return s, 32

# ---- 共用 ----
def drum():
    s = Song(9)
    for i in range(16):
        beat_war(s, i * 4, i, 'D')
        for k in range(8):
            if k % 2: s.n(TOM, i * 4 + k * .5, 52, .3, 52, 78)
    s.tr = {k: v for k, v in s.tr.items() if k[0] != TIMPANI}   # 長夜也要能疊，所以不放有音高的定音鼓
    return s, 16
def title():
    """片頭：戰鼓先進，號角起，主題奏滿"""
    s = Song(11)
    for i, c in enumerate('D D D D D D C D'.split() + PB):
        b = i * 4; beat_war(s, b, i, c)
        if i >= 2: snare(s, b, .6 if i < 8 else .85)
        if i >= 4: stabs(s, b, c, 46 if i < 8 else 62)
        if i < 4: s.anvil.append((b + 2, .07, 1))
    s.tune(HORN, 2, '- 2 D4 .5 D4 .5 A4 1 | A4 3 - 1 | - 2 D4 .5 F#4 .5 A4 1 | D5 3 - 1 | - 1 G4 1 E4 1 C5 1 | A4 4', 84, 0, 46)
    s.tune(HORN, 8, EMPIRE, 98, 0, 46); s.tune(TRUMPET, 12, part(EMPIRE, 4, 8), 86, 0, 60); s.n(PERC, 32, CYM, 3, 84)
    return s, 16
def intro(f):
    """開場號角：鏡頭掃過戰場的三小節，最後一拍接回平時的曲子"""
    s = Song(40 + len(f)); C = {'keep': 'D C D', 'orc': 'D C D', 'bone': 'Dm G Dm'}[f].split()
    for i, c in enumerate(C):
        b = i * 4; s.n(TAIKO, b, 42, 1, 108, 60); s.n(TAIKO, b + 1.5, 48, .5, 76, 60); s.n(TAIKO, b + 2, 45, 1, 92, 60)
        if f == 'keep': stabs(s, b, c, 60); s.anvil += [(b + 1, .08, 1), (b + 3, .08, 1)]
        if f == 'orc': chant(s, b, c, 108); beat_tribe(s, b, i, c)
        if f == 'bone': beat_bone(s, b, i, c); stabs(s, b, c, 48, pat=((0, .4), (2, .4)))
    for k in range(8): s.n(TOM, 10 + k * .25, 50 + k, .2, 56 + 7 * k, 50)
    if f == 'keep': s.tune(HORN, 0, 'D4 1 A4 1.5 G4 .5 A4 1 | C5 1.5 B4 .5 G4 1 E4 1 | A4 2 D5 2', 100, 0, 46); s.tune(TRUMPET, 2, 'A4 2 D5 2', 84, 0, 60)
    if f == 'orc': s.tune(PANFLUTE, 0, part(TRIBE, 0, 1) + '|' + part(TRIBE, 2, 3) + '| A4 .5 B4 .5 D5 3', 100, 0, 70); s.tune(TROMBONE, 2, 'D3 1 A3 1 D4 2', 80, 0, 56)
    if f == 'bone': s.tune(XYLO, 0, part(BONE, 0, 2) + '| D5 .5 F5 .5 A5 .5 F5 .5 D5 2', 96, 0, 50, .5); s.tune(BASSOON, 0, part(BONE, 0, 2) + '| D5 2 A4 2', 84, -24, 70, .7)
    return s, 3
CN = 'Dm Dm Eb Dm Dm Cm Eb Dm Dm Eb Cm Dm Bb Cm Eb Dm Dm Dm C G Dm Bb C Dm'.split()
def night():
    """長夜：神祕、緊繃，但不哀傷。低聲部、心跳鼓、遠處的主題號角"""
    s = Song(5)
    for i, c in enumerate(CN):
        b = i * 4; r = root(c, 38)
        for m in (root(c, 45), root(c, 45) + 7): s.n(CHOIR, b, m, 2.6, 62, 56)
        s.n(TAIKO, b, 40, 1, 66); s.n(TAIKO, b + .75, 40, 1, 48); s.n(TAIKO, b + 2.5, 43, .5, 34)   # 心跳
        for k in (0, 1.5, 3): s.n(PIZZ, b + k, r, .6, 72 if k == 0 else 52, 70)
        for k in range(8): s.n(MARIMBA, b + k * .5, voice(c, 50, 4)[[0, 2, 3, 2, 1, 2, 3, 2][k]], .4, 40 + 8 * (k % 4 == 0), 84)
        if i % 4 == 0: s.n(BELLS, b, 62, 4, 50, 92)
        if i % 4 == 2:
            for k in (1, 1.25, 2.75): s.n(PERC, b + k, RIM, .1, 44, 30)
    s.tune(CELESTA, 0, '- 2 D5 1 A5 1 | G5 2 F5 2 | - 1 Eb5 1 G5 1 Bb5 1 | A5 4 | - 2 D5 1 A5 1 | G5 2 Eb5 2 | - 1 Bb4 1 Eb5 1 G5 1 | F5 4', 62, 0, 40)
    s.tune(BASSOON, 8, 'D3 1 A3 1.5 G3 .5 A3 1 | Bb3 2 G3 2 | G3 1.5 Eb3 .5 C4 1 G3 1 | A3 4 | F3 1 D3 1 F3 1 Bb3 1 | C4 2 G3 2 | Bb3 1.5 G3 .5 Eb3 2 | D3 4', 78, 0, 74)
    s.tune(HORN, 16, EMPIRE.replace('F#4', 'F4'), 62, 0, 44); s.tune(CELESTA, 20, '- 2 A5 1 F5 1 | - 4 | - 2 G5 1 E5 1 | D5 4', 54, 0, 40)
    return s, 24
def beacon():
    """我方大燈塔亮著：主題大合奏"""
    s = Song(6)
    for i, c in enumerate(PB + PA):
        b = i * 4; beat_war(s, b, i, c); snare(s, b, .8); stabs(s, b, c, 64); v = voice(c, 57, 3)
        for m in v: s.n(CHOIR, b, m, 3.8, 82, 64)
        for k in range(8): s.n(HARP, b + k * .5, voice(c, 62, 4)[[0, 1, 2, 3, 2, 3, 1, 2][k]], .8, 66, 36)
        s.n(BELLS, b, v[0] + 12, 3, 66 if i % 2 == 0 else 50, 92)
        if i % 8 == 0: s.n(PERC, b, CYM, 3, 84)
    for bar, T in ((0, EMPIRE), (8, FORGE)): s.tune(TRUMPET, bar, T, 92, 0, 60); s.tune(HORN, bar, T, 98, 0, 46); s.tune(CHOIR, bar, T, 90, 12 if bar == 0 else 0, 70)
    return s, 16
def win():
    """片尾（勝）：主題完整奏一次，收在亮的 D 和弦"""
    s = Song(7)
    for i, c in enumerate(PB + ['D']):
        b = i * 4; last = i == 8
        if not last: beat_war(s, b, i, c); snare(s, b, .8); stabs(s, b, c, 62)
        for m in voice(c, 57, 4 if last else 3): s.n(CHOIR, b, m, 5 if last else 3.8, 88, 64)
        s.n(BELLS, b, voice(c, 69, 1)[0], 3, 66, 92)
        if i in (0, 8): s.n(PERC, b, CYM, 3, 90)
        if last:
            for m in (38, 45, 50, 54, 57): s.n(TROMBONE, b, m, 4.5, 74, 84)
            s.n(TUBA, b, 26, 4.5, 84); s.n(TIMPANI, b, 38, 2, 100); s.n(TAIKO, b, 40, 2, 112)
            for k in range(9): s.n(HARP, b + k * .2, voice('D', 50, 9)[k], 2, 74, 36)
    s.tune(HORN, 0, EMPIRE + '| D5 4', 100, 0, 46); s.tune(TRUMPET, 0, EMPIRE + '| D5 1 F#5 1 A5 2', 92, 0, 60)
    return s, 9
def lose():
    """片尾（敗）：號角獨自吹出主題的前半，鼓越來越遠，但最後留一個上揚的音"""
    s = Song(8); C = 'Dm Dm C Gm Dm D'.split()
    for i, c in enumerate(C):
        b = i * 4; s.n(TAIKO, b, 40, 1, 92 - 11 * i); s.n(TAIKO, b + 1.5, 45, 1, 62 - 7 * i); s.n(BELLS, b, root(c, 50), 4, 54, 92)
        for m in (root(c, 45), root(c, 45) + 7): s.n(CHOIR, b, m, 3.8, 66, 60)
        for k in range(4): s.n(LUTE2, b + k, voice(c, 50, 4)[k], 1.5, 58, 80)
    s.tune(HORN, 0, 'D4 1 A4 1.5 G4 .5 A4 1 | F4 1 D4 1 A4 2 | G4 1.5 E4 .5 C5 1 G4 1 | Bb4 1.5 A4 .5 G4 2 | F4 1 E4 1 D4 2 | - 1 D4 1 F#4 1 A4 1', 82, 0, 50)
    return s, 6

# ---- 短樂句（疊在配樂上，所以都在 D 上） ----
def jingle(k):
    s = Song(60 + len(k))
    if k == 'dusk': s.tune(HORN, 0, 'D4 .5 D4 .5 A3 2 - 1', 92, 0, 50); s.tune(TROMBONE, 0, 'D3 .5 D3 .5 A2 2 - 1', 74, 0, 80); s.n(TAIKO, 1, 40, 2, 104)
    if k == 'dawn':
        s.tune(HORN, 0, 'A3 .5 D4 .5 F#4 .5 A4 2 - .5', 86, 0, 50); s.tune(RECORDER, 0, '- 1 D5 .5 F#5 .5 A5 1.5 - .5', 66, 0, 76)
        for q in range(6): s.n(HARP, 1.5 + q * .12, voice('D', 62, 6)[q], 1.5, 64, 36)
    if k == 'age':
        s.tune(TRUMPET, 0, 'D4 .5 A4 .5 D5 .5 C5 .5 D5 2', 90, 0, 60); s.tune(HORN, 0, 'D4 .5 F#4 .5 A4 .5 G4 .5 A4 2', 90, 0, 46); s.n(TAIKO, 0, 45, 1, 96); s.n(TAIKO, 2, 40, 2, 110); s.n(PERC, 2, CYM, 2, 84); s.n(BELLS, 2, 74, 2, 66)
        for m in (50, 54, 57): s.n(CHOIR, 2, m, 2, 88)
    if k == 'lit': s.tune(LUTE, 0, 'D4 .25 F#4 .25 A4 .25 D5 1.25 - 2', 108, 0, 60); s.n(TAIKO, 0, 45, .8, 80); s.anvil = [(.75, .1, 1)]
    if k == 'lost': s.tune(TROMBONE, 0, 'A3 .5 F3 .5 D3 1.5 - 1.5', 84, 0, 60); s.n(TAIKO, 1, 40, 2, 108); s.n(TIMPANI, 1, 38, 1.5, 88)
    if k == 'born': s.tune(HORN, 0, 'D4 .5 A4 1.5 - 2', 82, 0, 50); s.n(PERC, 0, SNARE, .1, 80); s.n(PERC, .25, SNARE, .1, 64); s.n(PERC, .5, SNARE, .1, 92)
    if k == 'join': s.tune(LUTE, 0, 'A4 .5 B4 .5 D5 1 - 2', 100, 0, 60); s.tune(RECORDER, 0, 'F#4 .5 G4 .5 A4 1.5 - 1.5', 72, 0, 74); s.n(PERC, 1, TAMB, .1, 60)
    if k == 'alarm': s.tune(HORN, 0, 'D4 .25 D4 .25 D4 .5 A4 1 - 2', 100, 0, 50); s.tune(TRUMPET, 0, 'D4 .25 D4 .25 D4 .5 A4 1 - 2', 76, 0, 64); s.n(TAIKO, 0, 45, .5, 90); s.n(TAIKO, 1, 42, 1, 104)
    if k == 'relic':
        for q in range(8): s.n(HARP, q * .14, voice('D', 57, 8)[q], 1.5, 80, 44)
        s.n(BELLS, 1.1, 74, 2, 74); s.n(CELESTA, 1.1, 81, 2, 74); s.n(CHOIR, 1.1, 62, 1.5, 70); s.n(CHOIR, 1.1, 66, 1.5, 70)
    return s, 1

def noise(name, sec, peak):
    """兩個合成音效：點火的呼一聲、水潑到火的嘶聲"""
    g = np.random.default_rng(3); n = int(sec * SR); t = np.arange(n) / SR; w = g.normal(size=n); f = lambda lo, hi: sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), w)
    if name == 'ignite':
        x = f(90, 420) * np.minimum(t / .12, 1) * np.exp(-t * 3.2) * 2.2 + f(500, 2600) * np.minimum(t / .2, 1) * np.exp(-t * 5) * .8
        for q in g.uniform(.15, sec - .2, 26): i = int(q * SR); m = int(.012 * SR); x[i:i + m] += g.normal(size=m) * np.exp(-np.arange(m) / (m / 5)) * g.uniform(.2, .8) * np.exp(-q * 1.2)
    else: x = f(2200, 9000) * np.minimum(t / .02, 1) * np.exp(-t * 3) + f(300, 1200) * np.exp(-t * 9) * 1.3
    x *= np.minimum(1, (sec - t) / .1) * peak / abs(x).max(); d = tempfile.mkdtemp() + '/a.wav'; wavfile.write(d, SR, x.astype(np.float32))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', d, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', f'{OUT}/{name}.mp3'], check=True); print(name, sec, '秒')

ALL = {'title': (title, -17, {}), 'drum': (drum, -19, {'mono': True, 'wet': .18}), 'night': (night, -19, {'wet': .4}), 'beacon': (beacon, -16, {}), 'win': (win, -15, {'loop': False, 'tail': 5}), 'lose': (lose, -18, {'loop': False, 'tail': 5, 'wet': .4})}
for f in ('keep', 'orc', 'bone'):
    ALL |= {'day_' + f: (lambda f=f: day(f), -19, {'wet': .2}), 'grow_' + f: (lambda f=f: grow(f), -20, {'mono': True}), 'war_' + f: (lambda f=f: war(f), -18, {'mono': True, 'wet': .2}), 'intro_' + f: (lambda f=f: intro(f), -16, {'loop': False, 'tail': 2.5})}
for k in ('dusk', 'dawn', 'age', 'lit', 'lost', 'born', 'join', 'alarm', 'relic'): ALL['j_' + k] = (lambda k=k: jingle(k), -16, {'loop': False, 'tail': 2.2, 'mono': True})
if __name__ == '__main__':
    for k in sys.argv[1:] or [*ALL, 'ignite', 'hiss']:
        if k in ('ignite', 'hiss'): noise(k, 1.6 if k == 'ignite' else 1.1, .7); continue
        f, loud, o = ALL[k]; s, bars = f(); render('s_' + k, s, bars, loud, **o)

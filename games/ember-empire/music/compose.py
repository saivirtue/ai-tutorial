"""餘燼帝國的配樂：譜寫在這裡，用管弦取樣演奏，輸出到 ../snd/。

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
BPM, SR, TPB = 96, 48000, 480  # 48000：每一輪長度剛好是演奏器 64 格區塊的倍數，循環才接得起來
BEAT = 60 / BPM
PAD = 0.15  # 檔案頭尾多留一小段，循環點放在裡面，mp3 的空白就不會被聽到

HARP, DULCIMER, PIZZ, STRINGS, TREMOLO, CELLO, BASS = 46, 15, 45, 48, 44, 42, 43
FLUTE, HORN, TRUMPET, TROMBONE, TUBA, BASSOON, CHOIR = 73, 60, 56, 57, 58, 70, 52
XYLO, CELESTA, BELLS, TIMPANI, TAIKO, TOM, SPICC = 13, 8, 14, 47, 116, 117, 48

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

# ---- 主題 ----
CA = 'Dm Bb F C Dm Bb Gm A'.split()
CB = 'F C Gm Dm Bb F Gm A'.split()
CR = 'Dm C Bb Gm Dm C Gm A'.split()   # 喘口氣的一段
DAY = CA + CA + CB + CR
TA = '''D4 1.5 E4 .5 F4 1 A4 1 | Bb4 1.5 A4 .5 F4 2 | A4 1.5 G4 .5 F4 1 C4 1 | E4 3 C4 .5 E4 .5
D4 1.5 E4 .5 F4 1 A4 1 | D5 1.5 C5 .5 Bb4 1 A4 1 | G4 1.5 A4 .5 Bb4 1 G4 1 | A4 4'''
TB = '''C5 2 A4 1 C5 1 | E5 1.5 D5 .5 C5 1 G4 1 | D5 2 Bb4 1 D5 1 | A4 3 A4 .5 C5 .5
D5 1.5 E5 .5 F5 1 D5 1 | C5 1.5 Bb4 .5 A4 1 F4 1 | G4 1 A4 1 Bb4 1 D5 1 | C#5 2 A4 2'''

class Song:
    def __init__(self, seed=1): self.tr = {}; self.r = random.Random(seed)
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
        for i, ((prog, pan), L) in enumerate(self.tr.items()):
            c = i + (i >= 9); ev = [(0, 0, mido.Message('program_change', channel=c, program=prog)), (0, 0, mido.Message('control_change', channel=c, control=10, value=pan))]
            full = []   # 同一個音再彈時，前一次要先收掉，不然會把新的一起關掉
            for m in {x[1] for x in L}:
                R = sorted((t + k * beats, m, d, v) for k in range(reps) for t, q, d, v in L if q == m)
                full += [(t, m, min(d, R[i + 1][0] - t - .02) if i + 1 < len(R) else d, v) for i, (t, m, d, v) in enumerate(R)]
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
    x = x + wet * fftconvolve(x, hall(2.6), axes=0)[:len(x)]
    x = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), x, axis=0)
    if loop: a = int(round((L - PAD) * SR)); x = x[a:a + int(round((L + 2 * PAD) * SR))]   # 取第二輪，前一輪的尾音自然在裡面
    else: n = int((L + tail) * SR); x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]; k = int(1.5 * SR); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 2
    if mono: x = x.mean(1, keepdims=True)
    wavfile.write(wav, SR, x.astype(np.float32)); i, _ = lufs(wav); x *= 10 ** ((loud - i) / 20); pk = abs(x).max()
    if pk > .8: x = np.where(abs(x) > .6, np.sign(x) * (.6 + .25 * np.tanh((abs(x) - .6) / .25)), x)   # 只磨圓最尖的鼓點
    wavfile.write(wav, SR, x.astype(np.float32)); o = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k' if mono else '112k', o], check=True)
    i, q = lufs(o); print(f'{name:9} {len(x)/SR:6.2f} 秒  循環 {L if loop else 0:5.1f}  {i:6.1f} LUFS  峰值 {q:5.1f} dB  {os.path.getsize(o)//1024} KB')

# ---- 各層 ----
def day():
    """白天底層：豎琴分解和弦、揚琴、撥弦低音，長笛吹主題。只有一座火時就聽這個"""
    s = Song(1)
    for i, c in enumerate(DAY):
        b = i * 4; v = voice(c, 50, 5); rest = i >= 24; pat = [0, 2, 3, 4, 3, 2, 1, 2] if i % 2 == 0 else [0, 1, 2, 4, 3, 4, 2, 1]
        for k, j in enumerate(pat):
            if not rest or k % 2 == 0: s.n(HARP, b + k * .5, v[j], min(1.4, 3.9 - k * .5), 62 - 7 * (k % 2), 44)
        r = root(c, 38); s.n(PIZZ, b, r, .9, 66, 70); s.n(PIZZ, b + 2.5, r + (7 if i % 4 != 3 else 12), .4, 50, 70)
        if not rest: s.n(PIZZ, b + 3, r, .7, 54, 70)
        for m in voice(c, 53): s.n(STRINGS, b, m, 3.95, 34, 64)
        if 8 <= i < 24:
            for k in (.5, 1.5, 2, 3.5): s.n(DULCIMER, b + k, v[(int(k * 2) + i) % 3 + 2] + 12, .5, 42, 88)
    s.tune(FLUTE, 0, TA, 66, 12, 76); s.tune(FLUTE, 16, TB, 60, 0, 76)
    s.tune(FLUTE, 24, '- 4 | - 2 G4 1 E4 1 | F4 4 | - 4 | - 2 D4 1 F4 1 | E4 3 - 1 | - 1 Bb4 1 A4 1 G4 1 | A4 4', 52, 12, 76)
    return s, 32
def grow():
    """領土層：據點變多時疊上來。大提琴對位、弦樂、法國號把主題接過去"""
    s = Song(2)
    s.tune(CELLO, 0, 'F3 4 | D3 2 F3 2 | C3 4 | G3 3 E3 1 | F3 2 A3 2 | F3 2 D3 2 | Bb3 2 G3 2 | E3 2 C#3 2', 58, 0, 80)
    s.tune(HORN, 8, TA, 62, 0, 48); s.tune(CELLO, 8, 'A3 2 F3 2 | D3 4 | F3 2 A3 2 | G3 4 | A3 2 D3 2 | F3 4 | D3 2 Bb3 2 | A3 2 E3 2', 60, 0, 80)
    s.tune(STRINGS, 16, TB, 74, 12, 60); s.tune(STRINGS, 16, TB, 66, 0, 60)
    s.tune(HORN, 16, 'A3 4 | G3 4 | Bb3 4 | F3 2 A3 2 | D4 4 | A3 2 C4 2 | Bb3 4 | A3 2 C#4 2', 54, 0, 48)
    for i, c in enumerate(CB):
        for m in voice(c, 48): s.n(STRINGS, (16 + i) * 4, m, 3.9, 50, 72)
        s.n(TIMPANI, (16 + i) * 4, root(c, 38), 2, 48, 64)
    s.tune(CELLO, 24, 'D3 4 | E3 4 | F3 2 D3 2 | G3 4 | A3 4 | G3 2 E3 2 | D3 2 Bb3 2 | A3 2 C#4 2', 50, 0, 80)
    return s, 32
def war(foe):
    """交戰層：和白天同一套和弦。低弦連奏，旋律交給對手陣營的樂器"""
    s = Song(3 + len(foe))
    for i, c in enumerate(DAY):
        b = i * 4; r = root(c, 38); f = voice(c, r, 3)
        low = {'keep': CELLO, 'bone': PIZZ, 'orc': TROMBONE}[foe]
        for k in range(8):
            m = r if k in (0, 1, 3, 4, 6) else f[2 if k == 7 else 1]
            if foe == 'orc' and k in (1, 4, 5): continue
            s.n(low, b + k * .5, m, .32, (78 if k in (0, 3, 6) else 60) - (14 if foe == 'orc' else 0), 72)
            s.n(STRINGS, b + k * .5, m + 12, .28, 62 if k in (0, 3, 6) else 46, 56)
        s.n(BASS, b, r - 12 if r - 12 >= 28 else r, 1.4, 66); s.n(BASS, b + 1.5, r - 12 if r - 12 >= 28 else r, 1.4, 60)
    for bar, T in ((0, TA), (8, TA), (16, TB)):
        if foe == 'keep':
            if bar: s.tune(TRUMPET, bar, T, 66, 0, 52)
            s.tune(HORN, bar, T, 66, -12 if bar == 16 else 0, 46)
        if foe == 'bone':
            s.tune(XYLO, bar, T, 74, 12 if bar < 16 else 0, 40, .5); s.tune(BASSOON, bar, T, 70, -24 if bar == 16 else -12, 84, .7)
        if foe == 'orc':
            s.tune(TROMBONE, bar, T, 62, -24 if bar == 16 else -12, 50); s.tune(TUBA, bar, T, 60, -24 if bar < 16 else -36, 64)
    for i, c in enumerate(CR):   # 喘口氣的一段換成一問一答的重音
        b = (24 + i) * 4; v = voice(c, 50 if foe != 'orc' else 45); q = {'keep': HORN, 'bone': XYLO, 'orc': TROMBONE}[foe]
        for k in ((0, .75, 1.5) if i % 2 == 0 else (0, 2, 2.75, 3.5)):
            for m in v: s.n(q, b + k, m + (12 if foe == 'bone' else 0), .4, 68, 50)
    return s, 32
def drum():
    """戰鼓：沒有音高，白天夜裡都能疊"""
    s = Song(9)
    for i in range(16):
        b = i * 4; fill = i % 8 == 7
        for k, v in ((0, 104), (.75, 62), (1.5, 88), (2, 60), (2.5, 80), (3.5, 66)): s.n(TAIKO, b + k, 48 if v > 85 else 53, .5, v, 60)
        for k in range(8):
            if k % 2 or i % 4 == 3: s.n(TOM, b + k * .5, 55 if k % 4 == 3 else 50, .3, 50 + 5 * (k % 3), 78)
        if fill:
            for k in range(8): s.n(TOM, b + 2 + k * .25, 60 - k, .25, 60 + 5 * k, 50)
        if i % 8 == 0: s.n(TAIKO, b, 40, 1.5, 116, 64)
    return s, 16
CN = 'Dm Dm Eb Dm Gm Dm Eb A Dm Cm Bb A Dm Eb Gm A Dm Dm Bb Gm Eb Dm Gm A'.split()
def night():
    """長夜：步子放慢一半。人聲、顫弓、遠處的鐘，主題只剩碎片"""
    s = Song(5)
    for i, c in enumerate(CN):
        b = i * 4
        for m in voice(c, 50): s.n(CHOIR, b, m, 4, 50, 56)
        for m in voice(c, 45, 2): s.n(TREMOLO, b, m, 3.95, 44, 78)
        r = root(c, 33); s.n(BASS, b, r, 3.9, 62)
        s.n(TAIKO, b, 40, 1, 46); s.n(TAIKO, b + .75, 40, 1, 34)   # 心跳
        if i % 4 == 0: s.n(BELLS, b, 62, 4, 46, 90)
    s.tune(CELESTA, 0, '- 2 D5 1.5 E5 .5 | F5 2 A5 2 | - 4 | F5 1.5 E5 .5 D5 2 | - 2 Bb5 1 A5 1 | F5 4 | - 1 G5 1 Bb5 2 | A5 2 E5 2', 50, 0, 40)
    s.tune(CELLO, 8, 'D3 1.5 E3 .5 F3 1 A3 1 | G3 3 Eb3 1 | D3 2 F3 2 | E3 4 | F3 1.5 E3 .5 D3 2 | G3 2 Bb3 2 | Bb3 1.5 A3 .5 G3 2 | A3 4', 66, 0, 80)
    s.tune(CELESTA, 16, '- 1 A5 1 F5 1 D5 1 | - 4 | - 1 F5 1 D5 1 Bb4 1 | - 4 | - 1 G5 1 Eb5 1 Bb4 1 | A4 4 | - 2 D5 1 Bb4 1 | C#5 4', 48, 0, 40)
    return s, 24
def beacon():
    """我方大燈塔亮著：主題的大合奏"""
    s = Song(6)
    for i, c in enumerate(CB + CA):
        b = i * 4; r = root(c, 38); v = voice(c, 55, 3)
        for m in v: s.n(CHOIR, b, m, 3.95, 74, 64)
        for k in range(8): s.n(STRINGS, b + k * .5, voice(c, 50, 4)[[0, 2, 1, 3, 2, 3, 1, 2][k]], .45, 62, 80)
        for m in voice(c, 46): s.n(TROMBONE, b, m, 3.7, 52, 84)
        s.n(BASS, b, r - 12 if r - 12 >= 28 else r, 3.8, 76); s.n(TIMPANI, b, r, 1, 78); s.n(TIMPANI, b + 2, r, .5, 58); s.n(TIMPANI, b + 3.5, r, .5, 62)
        s.n(TAIKO, b, 45, 1, 84); s.n(TAIKO, b + 2.5, 50, 1, 62); s.n(BELLS, b, v[0] + 12, 3, 48 if i % 2 else 60, 92)
        for k in range(4): s.n(HARP, b + k, voice(c, 62, 4)[k], 1, 58, 36)
    for bar, T, up in ((0, TB, 0), (8, TA, 12)):
        s.tune(STRINGS, bar, T, 88, up, 50); s.tune(TRUMPET, bar, T, 74, up if bar == 0 else 0, 58); s.tune(HORN, bar, T, 80, 0 if bar else -12, 44)
    return s, 16
def win():
    s = Song(7); cs = ['D', 'G', 'A', 'D']
    T = 'D4 1.5 E4 .5 F#4 1 A4 1 | B4 1.5 A4 .5 G4 1 B4 1 | A4 1 B4 .5 C#5 .5 E5 2 | D5 4'
    for i, c in enumerate(cs):
        b = i * 4; d = 4 if i < 3 else 6
        for m in voice(c, 50, 4): s.n(STRINGS, b, m, d, 72, 76); s.n(CHOIR, b, m, d, 70)
        r = root(c, 38); s.n(BASS, b, r - 12 if r - 12 >= 28 else r, d, 78); s.n(TIMPANI, b, r, 2, 92); s.n(BELLS, b, root(c, 74), 4, 70, 90)
        for k in range(8 if i == 2 else 0): s.n(TIMPANI, b + 2 + k * .25, 45, .25, 50 + 6 * k)
    s.tune(TRUMPET, 0, T, 84, 0, 56); s.tune(HORN, 0, T, 84, 0, 46); s.tune(STRINGS, 0, T, 84, 12, 52); s.n(TAIKO, 12, 40, 2, 110)
    return s, 4
def lose():
    s = Song(8)
    s.tune(CELLO, 0, 'D3 1.5 E3 .5 F3 1 A3 1 | G3 1.5 F3 .5 Eb3 2 | D3 4', 74); s.tune(CELESTA, 2, '- 2 A4 1 F4 1 | D4 4', 44)
    for i, c in enumerate(['Dm', 'Cm', 'Dm', 'Dm']):
        for m in voice(c, 45): s.n(TREMOLO, i * 4, m, 4, 40, 80)
        s.n(BELLS, i * 4, 50, 4, 48, 90); s.n(BASS, i * 4, root(c, 33), 4, 56)
    return s, 4

ALL = {  # 名稱: (譜, 響度 LUFS, 其他)
    'day': (day, -19, {}), 'grow': (grow, -21, {'mono': True}), 'war_keep': (lambda: war('keep'), -19, {'mono': True}), 'war_bone': (lambda: war('bone'), -19, {'mono': True}),
    'war_orc': (lambda: war('orc'), -19, {'mono': True}), 'drum': (drum, -19, {'mono': True, 'wet': .18}), 'night': (night, -19, {'wet': .45}), 'beacon': (beacon, -16, {}),
    'win': (win, -16, {'loop': False, 'tail': 5}), 'lose': (lose, -19, {'loop': False, 'tail': 5, 'wet': .45}),
}
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: f, loud, o = ALL[k]; s, bars = f(); render('s_' + k, s, bars, loud, **o)

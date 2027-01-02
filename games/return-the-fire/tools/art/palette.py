# 色票：每種材質五階（最暗是輪廓）。同一張圖配三套顏色：灰色、火光下、彩色。
import numpy as np
TONES = 5
R = {
 'ink':    '#17131f #241d2e #3a3046 #5b4d66 #8a7a92',
 'skin':   '#5a2c2b #b06a4f #e09a72 #f6c29a #ffe3c4',
 'cloak':  '#1d2140 #2f3a6b #46579a #6a7fc4 #9db2e8',
 'scarf':  '#4a1220 #8f2433 #cf3f43 #ee6a55 #ffa27c',
 'boot':   '#2a1a1c #4c2f2b #754a38 #a06f4c #cb9a69',
 'iron':   '#20222f #3d4357 #656f86 #98a4b6 #d8e2ea',
 'wood':   '#33201f #5c3a2c #8a5a3c #b67f50 #dcaa72',
 'dwood':  '#241a22 #40292c #5f3e37 #805848 #a67c60',
 'roof':   '#44171f #7d2a2c #b4453a #da6d4c #f4a06c',
 'roof2':  '#16303c #24505a #37787a #5aa294 #93cbb0',
 'plaster':'#5a4740 #a98d74 #d9c19c #f2e2be #fff8e2',
 'stone':  '#2b2a3a #4b4b60 #73758a #a0a3b0 #d2d4d6',
 'leaf':   '#0c2629 #163f3c #27663f #4c9148 #93c457',
 'leaf2':   '#1b2c1e #34522a #5c7b30 #94a83e #d3d06a',
 'autumn':   '#431a1e #7f2f22 #bd5a28 #e68c38 #ffc765',
 'wheat':  '#5b3a1c #a06a24 #d79b33 #f2c955 #ffeb95',
 'straw':  '#54391f #96692f #c9984a #ecc777 #fff0b4',
 'grass':   '#123a34 #235a3c #3d7b44 #69a44f #a9cf66',
 'dirt':   '#3c2722 #694532 #94684a #bd9068 #dfb98e',
 'water':  '#15274a #22497a #337ba8 #5fb4cb #b5ebe6',
 'feather':'#4c2b33 #a57468 #e3c4a5 #fbefd6 #ffffff',
 'rust':   '#3f1820 #7c2f28 #b9532f #e1843d #ffc066',
 'teal':   '#0f2a33 #17505a #23807c #47b295 #98e2b4',
 'comb':   '#55101f #a11f2c #de3a38 #fb6b56 #ffb090',
 'beak':   '#5e3112 #b06a18 #eda32b #ffd057 #fff2a6',
 'pump':   '#50200f #97431a #de7426 #fb9f3d #ffd07a',
 'soot':   '#0f0e17 #1b1a28 #37364a #5a5971 #8d8ca3',
 'bone':   '#3e3a48 #7c7782 #b8b3b3 #e6e0d6 #ffffff',
 'blue':   '#1b2a55 #2e4f92 #4a80c8 #7fb4e6 #c4e4fa',
 'pink':   '#5a2344 #9c3f68 #d96a8b #f79db0 #ffd3d6',
 'moss':   '#1c2a22 #33472f #566b3c #83954f #b9c279',
 'white':  '#5d5a6e #a9a8b5 #dcdcdf #f6f4ee #ffffff',
 'fire':   '#a3261d #e2541f #ff9a2e #ffd451 #fff7c9',   # 火：永遠是彩色
 'glow':   '#7a2b1c #c4571f #ffb03c #ffe27a #fffbe0',
 'eye':    '#120d16 #120d16 #2a2030 #ffffff #ffffff',
 'sky':    '#4a69a6 #6689c0 #93a9d2 #e0c8cc #fff0da',   # 腳下的雲海：暗的時候幾乎看不見，亮了才是早晨
}
NAMES = list(R); RAMP = {k: i for i, k in enumerate(NAMES)}; LIT = {'fire', 'glow'}
hx = lambda h: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)
lum = lambda c: (c @ [.299, .587, .114])/255
DIM = {'sky': ('#14161e #1b1d28 #252833 #4a4f5b #828791', '#2a141a #2a141a #47201f #c86c31 #fcc067')}
GRAY = [hx(c) for c in '#0e0f16 #181a23 #252833 #353945 #4a4f5b #646975 #828791 #a3a7ad #c6c9cb'.split()]
EMB = [hx(c) for c in '#160d14 #2a141a #47201f #6e3222 #9a4b28 #c86c31 #ea9644 #fcc067 #ffe6a2'.split()]
def pick(tab, v): return tab[int(np.clip(round(v*(len(tab)-1)), 0, len(tab)-1))]
def table():
    """256 × 3 列（灰、火光、彩色）"""
    T = np.zeros((3, 256, 3), np.uint8)
    for n, row in R.items():
        for t, h in enumerate(row.split()):
            c = hx(h); v = lum(c); i = RAMP[n]*TONES+t+1; g = v**.86*.93+(.05 if n == 'dirt' and t else 0)   # 路比草地亮一點，才看得出往哪走
            T[0, i] = c if n in LIT else pick(GRAY, g); T[1, i] = c if n in LIT else pick(EMB, min(1, v**.85*1.02)); T[2, i] = c
            if n in DIM: T[0, i], T[1, i] = (hx(DIM[n][k].split()[t]) for k in (0, 1))
    return T

# 房間模型：Blender 蓋好、打好燈，再把光影整張烤進一張貼圖。遊戲裡不用算燈，手機也跑得順
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import bmesh, numpy as np
R = random.Random(7)
W, H, D = 2.3, 3.0, 1.5
STONE, DARK = '#5d5666', '#3b3646'

def shell(wall, floor, trim='#6b5a52', half=W, openL=False, hole=False):
    """外殼：左邊封起來、右邊（樓梯那側）是拱門"""
    m, f, s = mat(wall), mat(floor), mat(STONE)
    box((0, D-.06, H/2), (half*2, .12, H), m, 0)
    if hole:
        for a, b in ((-half, -.6), (.6, half)): box(((a+b)/2, 0, -.1), (b-a, D*2, .2), f, .01)
        box((0, -.45, -.1), (1.2, 2.1, .2), f, .01)
    else: box((0, 0, -.1), (half*2, D*2, .2), f, .01)
    box((0, 0, H+.0), (half*2, D*2, .2), mat(trim), .01)
    if not openL:
        box((-half+.07, 0, H/2), (.14, D*2, H), m, 0)
        # 右側：門洞上方與後方的牆
        if half == W:
            box((half-.07, 0, 2.55), (.14, D*2, .8), m, 0); box((half-.07, 1.2, 1.1), (.14, .6, 2.2), m, 0); box((half-.07, -1.38, 1.1), (.14, .24, 2.2), m, 0)
            for z in (.15, .55, .95, 1.35, 1.75, 2.1): box((half-.09, -1.36, z), (.2, .3, .36), s, .04)
        else: box((half-.07, 0, H/2), (.14, D*2, H), m, 0)
    # 正面的石框
    n = int(half*2/.46)
    for i in range(n):
        x = -half+(i+.5)*half*2/n
        if not (hole and False): box((x, -D-.01, -.1), (half*2/n-.02, .1, .2), s, .03)
        box((x, -D-.01, H), (half*2/n-.02, .1, .22), s, .03)

def planks(c1, c2, half=W, y0=-1.45, y1=1.35, n=9):
    for i in range(n):
        w = (y1-y0)/n; box((-.0, y0+(i+.5)*w, .012), (half*2-.2, w-.02, .03), mat(c1 if i % 2 else c2), .008)
def tiles(c1, c2, half=W, s=.44):
    nx = int((half*2-.2)/s)
    for i in range(nx):
        for j in range(6): box((-half+.1+(i+.5)*(half*2-.2)/nx, -1.42+(j+.5)*.47, .012), (s-.03, .44, .03), mat(c1 if (i+j) % 2 else c2), .01)
def lamp(p, col='#ffc36b', pw=60, r=.12, rope=True):
    x, y, z = p; ball(p, r, mat(col, emit=5), n=14)
    if rope: cyl((x, y, (z+H)/2), .012, H-z, mat('#3a2c28'), n=6); cyl((x, y, z+r*.9), r*.7, .05, mat('#3a2c28'), n=12)
    light((x, y-.02, z-r-.12), col, pw)
def shelf(x, z, w, items=None, y=1.3, c='#7a4d2e'):
    box((x, y, z), (w, .26, .05), mat(c), .012)
    if items: 
        for i in range(items): 
            k = R.choice(['#d9694f', '#e8b04a', '#6fa58f', '#8f6bb0', '#e8dcc0']); X = x-w/2+(i+.5)*w/items; h = R.uniform(.12, .22)
            cyl((X, y-.02, z+.03+h/2), .06, h, mat(k, .4), n=12); cyl((X, y-.02, z+.045+h), .045, .035, mat('#8a6038'), n=10)
def rug(x, y, rx, ry, c, c2):
    cyl((x, y, .035), 1, .02, mat(c2), n=32, scale=(rx, ry, 1), bevel=0); cyl((x, y, .045), 1, .02, mat(c), n=32, scale=(rx*.82, ry*.82, 1), bevel=0)
def table(x, y, w, d, h, c='#8a5a34'):
    box((x, y, h), (w, d, .07), mat(c), .02)
    for sx in (-1, 1):
        for sy in (-1, 1): box((x+sx*(w/2-.07), y+sy*(d/2-.07), h/2), (.07, .07, h), mat(c), .01)
def stool(x, y, h=.36, c='#8a5a34', top='#c8553d'):
    cyl((x, y, h), .19, .08, mat(top), n=18, bevel=.03); [cyl((x+math.cos(a)*.12, y+math.sin(a)*.12, h/2), .025, h, mat(c), n=8) for a in (0.5, 2.6, 4.7)]
def bunting(z, cols, half=W-.2, y=1.25, sag=.22):
    n = int(half*2/.32)
    for i in range(n):
        t = (i+.5)/n; x = -half+t*half*2; Z = z-sag*math.sin(t*math.pi)
        cyl((x, y, Z-.1), .11, .02, mat(cols[i % len(cols)]), n=3, rot=(90, 0, 0), bevel=0, scale=(1, 1, 1.0))
def barrel(p, r=.24, h=.5, c='#8a5a34', rot=None):
    cyl(p, r, h, mat(c), n=18, rot=rot, bevel=.05)
    for k in (-.32, .32):
        q = Vector(p); d = Vector((0, 0, k*h)); 
        if rot: d.rotate(__import__('mathutils').Euler([math.radians(a) for a in rot]))
        torus(q+d, r+.004, .018, mat('#4a4f58', .4), rot, 20, 6)
def mush(x, y, z, s, c, em=0, stem='#efe3cc'):
    cyl((x, y, z+.2*s), .07*s, .4*s, mat(stem), .05*s, n=12); 
    o = ball((x, y, z+.4*s), .24*s, mat(c, emit=em), (1, 1, .68)); 
    for a in (.3, 1.7, 3.3, 5): ball((x+math.cos(a)*.15*s, y+math.sin(a)*.15*s-.02, z+.5*s), .035*s, mat('#fff3d6'), (1, 1, .5), n=8)

def kitchen():
    shell('#c9825a', '#7d4a37'); tiles('#e9cfa6', '#c98f68')
    for i in range(10):
        for j in range(3): box((-2+i*.44, 1.36, .9+j*.3), (.41, .04, .27), mat(['#f2e2c2', '#e8d2aa', '#dcbf92'][(i*3+j*2) % 3], .4), .015)
    box((-1.35, .95, .45), (1.15, .8, .9), mat('#8f4a3c'), .05); box((-1.35, .53, .36), (.6, .06, .42), mat('#2a1d1c'), .03); box((-1.35, .56, .28), (.48, .06, .2), mat('#ff8a2e', emit=6), .03); light((-1.35, .3, .35), '#ff8a3a', 14, .1)
    box((-1.35, .95, .93), (1.25, .88, .07), mat('#4a4f58', .4), .02); cyl((-1.35, .95, 2.1), .22, 1.7, mat('#4a4f58', .5), n=16)
    cyl((-1.55, .8, 1.13), .24, .3, mat('#5b606b', .35), n=22, bevel=.04); cyl((-1.55, .8, 1.29), .2, .02, mat('#e8a23c', .3), n=20); cyl((-1.02, .8, 1.02), .17, .08, mat('#3c4048', .4), n=18)
    shelf(.55, 1.95, 1.7, 7); shelf(.55, 2.4, 1.7, 6)
    for i, x in enumerate((-.05, .3, .65)): cyl((x, 1.26, 1.5), .13+.02*(i % 2), .04, mat('#4a4f58', .35), n=18, rot=(90, 0, 0)); box((x, 1.26, 1.72), (.03, .03, .2), mat('#7a4a2c'), .005)
    for i in range(6): ball((1.45+.05*(i % 2), 1.15, 2.6-i*.13), .085, mat('#e8c27a' if i % 2 else '#c8553d'), n=10)
    table(.55, .35, 1.3, .7, .68); ball((.3, .3, .8), .14, mat('#d99b52'), (1.5, .9, .75)); ball((.62, .4, .8), .1, mat('#d99b52'), (1, 1, .8)); [ball((.95+dx, .3+dy, .77), .07, mat('#c8412f'), n=10) for dx, dy in ((0, 0), (.13, .05), (.05, .13))]
    stool(-.25, -.1); stool(1.35, .0); barrel((1.75, .95, .3), .22); lamp((.1, -.1, 2.35), pw=75)
def forge():
    shell('#4e4650', '#38333f'); tiles('#5f5862', '#4b4550')
    for i in range(22): box((R.uniform(-2, 2), 1.38, R.uniform(.3, 2.7)), (R.uniform(.3, .5), .06, .2), mat(R.choice(['#5c525c', '#453d48', '#6a5e64'])), .03)
    box((-1.3, .95, .65), (1.4, .9, 1.3), mat('#6b4a48'), .06); cyl((-1.3, .47, .72), .38, .16, mat('#2a1d1c'), n=24, rot=(90, 0, 0)); cyl((-1.3, .42, .7), .3, .14, mat('#ff6a1e', emit=9), n=24, rot=(90, 0, 0)); light((-1.3, .1, .75), '#ff7a2a', 55, .2)
    cyl((-1.3, 1, 1.75), .7, 1.0, mat('#5b3f40'), .3, n=4, rot=(0, 0, 45)); cyl((-1.3, 1, 2.6), .28, .8, mat('#5b3f40'), n=14)
    cyl((.1, .1, .22), .24, .44, mat('#7a4d2e'), n=14); box((.1, .1, .53), (.62, .26, .18), mat('#747a86', .3, 0, .4), .04); cyl((.5, .1, .55), .1, .3, mat('#747a86', .3, 0, .4), .01, n=12, rot=(0, 90, 0)); box((-.02, .08, .635), (.35, .07, .03), mat('#ff9a3a', emit=5), .005)
    box((1.0, 1.28, 1.7), (1.3, .08, .1), mat('#7a4d2e'), .02)
    for i in range(5): box((.5+i*.25, 1.22, 1.35), (.04, .04, .6), mat('#8a5a34'), .008); box((.5+i*.25, 1.2, 1.05), (.16, .06, .12+.03*(i % 3)), mat('#8e95a3', .3, 0, .4), .02)
    barrel((1.65, .8, .3), .25, .55); cyl((1.65, .8, .575), .21, .02, mat('#3f6f86', .1), n=18); [box((1.25+i*.02, .95, .12+i*.13), (.5, .14, .1), mat('#a9afba', .3, 0, .4), .02) for i in range(3)]
    for i in range(7): torus((.35, .6, 2.85-i*.11), .055, .014, mat('#747a86', .4), (90, 0, 90*(i % 2)), 12, 6)
    lamp((1.1, -.2, 2.3), '#ffae5c', 38)
def library():
    shell('#3f6a55', '#6b4530'); planks('#8a5c3a', '#7a4f31')
    for bx, bw in ((-1.45, 1.2), (-.1, 1.3), (1.3, 1.2)):
        box((bx, 1.2, 1.3), (bw, .3, 2.6), mat('#5b3826'), .02)
        for r in range(5):
            z = .18+r*.5; box((bx, 1.03, z+.17), (bw-.12, .06, .42), mat('#3a241a'), .01); x = bx-bw/2+.1
            while x < bx+bw/2-.12:
                w = R.uniform(.05, .1); h = R.uniform(.26, .38); box((x+w/2, .99, z-.03+h/2), (w-.008, .16, h), mat(R.choice(['#c8553d', '#e0a63c', '#3f7f8c', '#7b5aa6', '#d9c9a4', '#5d8f56', '#a83f55'])), .008, (0, R.choice([0, 0, 0, 7]), 0)); x += w
    box((.65, .55, 1.3), (.06, .06, 2.7), mat('#b07a45'), .01, (-14, 0, 0)); box((1.05, .55, 1.3), (.06, .06, 2.7), mat('#b07a45'), .01, (-14, 0, 0)); [box((.85, .85-.5*(1-k/6)+.0, .25+k*.4), (.4, .05, .05), mat('#b07a45'), .01) for k in range(6)]
    rug(-.6, -.35, 1.25, .75, '#a83f55', '#e0a63c'); table(-1.2, .25, 1.0, .55, .62); box((-1.3, .2, .69), (.42, .3, .03), mat('#fff3d6'), .008, (0, 0, 8)); cyl((-.85, .3, .74), .045, .16, mat('#fff3d6'), n=10); ball((-.85, .3, .86), .035, mat('#ffcf5a', emit=8), (1, 1, 1.6), n=10); light((-.85, .15, .95), '#ffc36b', 12, .05)
    box((.35, -.15, .27), (.62, .55, .3), mat('#c8553d'), .1); box((.35, .13, .58), (.62, .18, .62), mat('#c8553d'), .08); [box((.35+s*.33, -.15, .42), (.14, .55, .34), mat('#b34733'), .06) for s in (-1, 1)]
    ball((1.55, .1, .85), .23, mat('#3f7f8c', .35)); torus((1.55, .1, .85), .27, .016, mat('#e0a63c', .3), (70, 20, 0)); cyl((1.55, .1, .33), .04, .6, mat('#5b3826'), n=10); cyl((1.55, .1, .06), .17, .05, mat('#5b3826'), n=16)
    [box((-1.9, -.7+.02*i, .07+i*.075), (.36, .27, .07), mat(['#c8553d', '#3f7f8c', '#e0a63c', '#7b5aa6'][i]), .01, (0, 0, i*9)) for i in range(4)]; lamp((-.3, -.1, 2.35), pw=75)
def bath():
    shell('#5aa3a0', '#3f6f78'); tiles('#8fcac0', '#6fb1ad')
    for i in range(10):
        for j in range(9): box((-1.98+i*.44, 1.37, .2+j*.3), (.41, .04, .27), mat(['#a9ddd0', '#8fcac0', '#7dbdb8', '#f2e8cf'][(i*5+j*3+(i*j) % 3) % 4 if (j != 4) else 3], .25), .015)
    cyl((-.75, .3, .38), 1.02, .76, mat('#b07a45'), 1.08, n=30, bevel=.03); cyl((-.75, .3, .7), .93, .1, mat('#bff0ea', .05, .25), n=30); [torus((-.75, .3, z), 1.055, .025, mat('#7a4d2e'), n=36, k=6) for z in (.2, .58)]
    ball((-1.2, .1, .79), .1, mat('#f2c53d'), (1.1, .8, .8)); ball((-1.14, .02, .9), .065, mat('#f2c53d')); cyl((-1.12, -.06, .89), .025, .05, mat('#e0703a'), .005, n=8, rot=(90, 0, 0))
    box((1.05, .8, .22), (.9, .4, .08), mat('#b07a45'), .02); [box((1.05+s*.35, .8, .1), (.08, .36, .2), mat('#b07a45'), .01) for s in (-1, 1)]; [cyl((.8+i*.02, .8, .33+i*.1), .1, .4, mat(c), n=14, rot=(0, 90, 0)) for i, c in enumerate(('#fff3d6', '#e8907c', '#fff3d6'))]; cyl((1.35, .8, .36), .12, .2, mat('#c9925a'), .14, n=16)
    box((1.05, 1.3, 1.85), (1, .05, .05), mat('#7a4d2e'), .01); box((.85, 1.27, 1.55), (.36, .04, .62), mat('#e8907c'), .015); box((1.3, 1.27, 1.6), (.32, .04, .5), mat('#fff3d6'), .015)
    cyl((-1.9, 1.1, 1.5), .07, 3, mat('#c98b4a', .3, 0, .5), n=12); cyl((-1.65, 1.1, 1.3), .05, .5, mat('#c98b4a', .3, 0, .5), n=12, rot=(0, 90, 0)); mush(1.75, .9, 0, .7, '#e8907c')
    ball((.4, .2, 2.4), .24, mat('#fff0c8', emit=4), (1, 1, .85)); light((.4, 0, 2.0), '#ffe2a8', 75)
def garden():
    shell('#5b4a3c', '#4a3828', '#4a3b30')
    for i in range(16): rock((R.uniform(-2.1, 2.1), 1.38, R.uniform(.3, 2.8)), R.uniform(.15, .3), mat(R.choice(['#6b5644', '#54432f', '#75604c'])), i, (1.2, .4, 1))
    for x, w in ((-1.25, 1.5), (.75, 1.6)): box((x, .75, .2), (w, .85, .4), mat('#8a5a34'), .03); box((x, .75, .39), (w-.12, .72, .06), mat('#3a2619'), .02)
    for x, y, s, c, e in ((-1.7, .85, 1.7, '#e0604a', 0), (-1.2, .65, 1.1, '#5fd0c0', 1.6), (-.8, .9, 1.4, '#e8a03c', 0), (.25, .85, 2.0, '#9a6fd0', .5), (.75, .6, 1.0, '#e0604a', 0), (1.1, .9, 1.5, '#5fd0c0', 1.6), (1.4, .6, .8, '#e8a03c', 0)): mush(x, y, .4, s, c, e)
    light((-1.2, .2, 1.0), '#7fe8d8', 12); light((1.1, .3, 1.2), '#7fe8d8', 14)
    for i in range(9):
        x = -2+i*.5; tube([(x, 1.2, 2.95), (x+R.uniform(-.1, .1), 1.1, 2.6), (x+R.uniform(-.15, .15), 1.05, R.uniform(1.9, 2.4))], .018, mat('#5d8f56')); [ball((x+R.uniform(-.1, .1), 1.05, 2.85-k*.18), .07, mat('#79b061'), (1.3, .5, .8), n=8) for k in range(3)]
    [ball((R.uniform(-2, 1.8), R.uniform(-1.3, 0), .02), R.uniform(.1, .22), mat(R.choice(['#6f9a50', '#5d8f56'])), (1.4, 1, .22), n=12) for i in range(12)]
    cyl((-.25, -.1, .17), .15, .28, mat('#5f8fa8', .35), n=18); tube([(-.1, -.1, .15), (.1, -.1, .26), (.18, -.1, .36)], .03, mat('#5f8fa8', .35)); torus((-.35, -.1, .2), .1, .018, mat('#5f8fa8', .35), (90, 0, 0), 16, 6); lamp((-.2, -.1, 2.35), '#ffd98a', 60)
def bedroom():
    shell('#5a5f95', '#4d3b52'); planks('#7d5a6a', '#6f4f60')
    for i in range(16): cyl((R.uniform(-1.9, 1.9), 1.36, R.uniform(1.3, 2.8)), .05, .02, mat('#f7e28a', emit=.6), n=5, rot=(90, R.uniform(0, 70), 0), bevel=0)
    for x, c, c2 in ((-1.35, '#e07a5f', '#f4d9a8'), (.75, '#4f9d8f', '#f4d9a8')):
        box((x, .6, .22), (1.3, 1.3, .22), mat('#8a5a34'), .04); box((x, 1.27, .6), (1.36, .1, .9), mat('#8a5a34'), .06); box((x, .6, .4), (1.2, 1.24, .2), mat('#fff3e0'), .08); box((x, .3, .47), (1.26, .8, .2), mat(c), .09); [box((x-.42+k*.42, .3, .575), (.2, .7, .02), mat(c2), .008) for k in range(3)]; box((x, 1.0, .58), (.66, .32, .17), mat('#ffffff'), .08)
    box((-.3, 1.1, .25), (.42, .4, .5), mat('#8a5a34'), .03); ball((-.3, 1.05, .72), .16, mat('#ffe9b0', emit=5)); cyl((-.3, 1.05, .54), .07, .1, mat('#6b4526'), n=10); light((-.3, .7, .95), '#ffd98a', 28)
    rug(-.3, -.75, .95, .5, '#c98bb0', '#f4d9a8'); [box((.15+s*.1, -.55, .07), (.13, .26, .1), mat('#e07a5f'), .04) for s in (-1, 1)]
    box((1.85, .95, .75), (.5, .6, 1.5), mat('#7a4d2e'), .04); torus((-.3, 1.3, 2.0), .34, .05, mat('#f7e28a', emit=1.4), (90, 0, 0)); lamp((.2, -.3, 2.5), '#c9b8ff', 48, .1)
def stage():
    shell('#7a3040', '#4d2b2b'); planks('#8a5232', '#7a4629')
    box((-.45, .65, .17), (3.1, 1.3, .34), mat('#a8683c'), .03); [box((-1.9+i*.32, .0, .17), (.02, .02, .3), mat('#6b3d22'), 0) for i in range(10)]
    for i in range(15):
        x = -2.05+i*.285; k = abs(i-6)/7; 
        if x < 1.5: cyl((x, 1.12+.06*(i % 2), 1.75), .15, 2.5, mat('#c23b3b' if i % 2 else '#a82f36'), n=12, bevel=0)
    for s in (-1, 1): [cyl((-.45+s*(1.35+j*.16), .15+.05*(j % 2), 1.65), .13, 2.7, mat('#d9483f' if j % 2 else '#c23b3b'), n=12, bevel=0) for j in range(3)]
    for i in range(7): ball((-1.75+i*.44, .05, 2.75), .25, mat('#d9483f'), (1, .45, .75), n=14); 
    box((-.45, .02, 2.93), (3.4, .2, .1), mat('#e0a63c', .4), .03); [ball((-1.7+i*.42, -.03, .37), .06, mat('#ffe08a', emit=6), n=10) for i in range(7)]; [light((-1.4+i*.95, -.25, .5), '#ffd98a', 8, .05) for i in range(3)]
    cyl((-.45, .88, 1.75), .5, .04, mat('#f7e28a', emit=.9), n=30, rot=(90, 0, 0)); [box((1.45, -.9+i*.75, .3), (.75, .25, .07), mat('#8a5a34'), .02) for i in range(2)]; [box((1.45+s*.28, -.9+i*.75, .14), (.06, .2, .28), mat('#8a5a34'), .01) for i in range(2) for s in (-1, 1)]
    lamp((-.45, -.5, 2.45), '#ffd98a', 60); lamp((1.6, .6, 2.2), '#ffb35c', 22, .09)
def tea():
    shell('#d8c49a', '#7a6a44'); [box((-1.45+i*1.42, -.05, .02), (1.38, 2.7, .05), mat('#b9b06a' if i % 2 else '#c4ba74'), .01) for i in range(3)]; [box((-2.16+i*1.42, -.05, .03), (.06, 2.7, .05), mat('#4b5d3f'), .005) for i in range(4)]
    for x in (-1.45, -.35): box((x, 1.3, 1.35), (1.0, .05, 2.2), mat('#fff6df', emit=.5), .01); [box((x-.5+k*.25, 1.26, 1.35), (.03, .04, 2.2), mat('#6b4526'), 0) for k in range(5)]; [box((x, 1.26, .25+k*.55), (1.0, .04, .03), mat('#6b4526'), 0) for k in range(5)]
    box((1.15, 1.25, 1.75), (.62, .04, 1.3), mat('#f7ecd0'), .01); cyl((1.15, 1.22, 1.95), .2, .02, mat('#d6453a'), n=24, rot=(90, 0, 0), bevel=0); tube([(.95, 1.21, 1.3), (1.1, 1.21, 1.6), (1.3, 1.21, 1.5)], .02, mat('#33402f')); box((1.15, 1.05, .2), (1, .5, .4), mat('#6b4526'), .03); cyl((1.1, 1, .53), .1, .26, mat('#3f7f8c', .3), .06, n=16); [ball((1.1+R.uniform(-.2, .2), 1, .85+R.uniform(0, .25)), .055, mat('#f2a7a0'), n=8) for _ in range(9)]; tube([(1.1, 1, .6), (1.05, 1, .85), (1.2, 1, 1.1)], .015, mat('#6b4526'))
    cyl((-.5, .15, .34), .68, .08, mat('#7a4a2c', .35), n=30); [cyl((-.5+math.cos(a)*.42, .15+math.sin(a)*.42, .17), .045, .32, mat('#5b3826'), n=10) for a in (.8, 2.4, 3.9, 5.5)]
    ball((-.55, .2, .5), .15, mat('#4d4a55', .3), (1.1, 1.1, .85)); torus((-.55, .2, .64), .11, .015, mat('#4d4a55', .3), (90, 0, 0), 16, 6); tube([(-.42, .2, .48), (-.32, .2, .55), (-.27, .2, .62)], .028, mat('#4d4a55', .3)); [cyl((-.5+dx, .15+dy, .42), .055, .08, mat('#8fc0a8', .3), .07, n=14) for dx, dy in ((-.42, -.1), (.3, -.22), (-.05, -.4))]; cyl((-.12, .3, .4), .13, .03, mat('#fff3d6'), n=18); [ball((-.12+dx, .3+dy, .45), .05, mat(c), n=10) for dx, dy, c in ((-.05, 0, '#f2a7a0'), (.05, .02, '#a9c97a'), (0, -.06, '#fff3e0'))]
    [cyl((x, y, .1), .27, .1, mat(c), n=22, bevel=.04) for x, y, c in ((-1.45, .1, '#c8553d'), (.5, .05, '#3f7f8c'), (-.5, -.75, '#e0a63c'))]
    cyl((.35, .4, 2.35), .2, .42, mat('#ffd9a0', emit=4), n=20, bevel=.05); [torus((.35, .4, 2.18+k*.085), .203, .008, mat('#a8683c'), n=20, k=5) for k in range(5)]; light((.35, .1, 2.0), '#ffd08a', 70)
def star():
    shell('#2a2f5e', '#242748'); tiles('#3b4180', '#333873')
    cyl((-.4, 1.3, 1.65), 1.15, .08, mat('#101538'), n=40, rot=(90, 0, 0)); torus((-.4, 1.25, 1.65), 1.15, .1, mat('#c99a3e', .3, 0, .4), (90, 0, 0), 44, 10)
    for i in range(46):
        a, r = R.uniform(0, 6.28), 1.02*math.sqrt(R.random()); ball((-.4+math.cos(a)*r, 1.24, 1.65+math.sin(a)*r), R.choice([.012, .018, .03]), mat(R.choice(['#ffffff', '#cfe0ff', '#ffe9b0']), emit=6), n=6)
    cyl((-.85, 1.25, 2.05), .17, .03, mat('#fff0c0', emit=4), n=22, rot=(90, 0, 0)); tube([(-1.3, 1.24, 1.2), (-.6, 1.24, 1.5), (.0, 1.24, 1.95), (.45, 1.24, 2.0)], .05, mat('#7f8fe0', emit=1.2)); light((-.4, .6, 1.7), '#a9bcff', 45, .5)
    for x, z, s, c in ((1.45, 0, 1.2, '#8fb7ff'), (1.75, 0, .8, '#c79bff'), (1.2, 0, .6, '#9be8e0'), (-2.0, 0, .9, '#c79bff'), (-1.85, 0, .5, '#8fb7ff')): cyl((x, 1.0, .35*s), .14*s, .7*s, mat(c, .1, 1.3), .1*s, n=6, rot=(8, (x*7) % 18-9, 0), bevel=0); cyl((x+.01*((x*7) % 18-9)*s*.7, .95, .78*s), .1*s, .2*s, mat(c, .1, 1.3), .0, n=6, bevel=0)
    light((1.4, .5, .7), '#a9bcff', 14); [cyl((.45+math.cos(a)*.2, .3+math.sin(a)*.2, .4), .025, .85, mat('#7a4d2e'), n=8, rot=(math.sin(a)*14, -math.cos(a)*14, 0)) for a in (.4, 2.5, 4.6)]; cyl((.38, .35, 1.0), .1, .75, mat('#c99a3e', .3, 0, .4), .14, n=18, rot=(-50, -25, 0)); cyl((.52, .12, .78), .06, .2, mat('#4a4f58', .4), n=14, rot=(-50, -25, 0))
    rug(-.9, -.4, .9, .6, '#5b62b0', '#c99a3e'); [ball((-1.2+i*.55, -.35, .13), .24, mat(c), (1.2, 1, .5)) for i, c in enumerate(('#e07a5f', '#c99a3e'))]; lamp((1.1, -.4, 2.45), '#ffe2a8', 26, .09)
def tailor():
    shell('#d99a8c', '#7a5040'); planks('#b98a62', '#a97c56')
    box((-.55, 1.32, 1.9), (2.4, .05, 1.1), mat('#8a5a34'), .02); cs = ['#c8412f', '#e8a03c', '#f7e28a', '#6fa565', '#3f8f9c', '#4f5fa8', '#8f5fb0', '#e8907c']
    for i in range(8):
        for j in range(3): cyl((-1.55+i*.285, 1.22, 1.55+j*.35), .1, .17, mat(cs[(i+j*3) % 8]), n=14, rot=(90, 0, 0), bevel=.03)
    for s in (-1, 1): box((-1.4+s*.55, .55, .75), (.09, .5, 1.5), mat('#7a4d2e'), .02)
    [box((-1.4, .55+.2*k, z), (1.15, .09, .09), mat('#7a4d2e'), .02) for k, z in ((-1, 1.45), (1, 1.45), (-1, .3), (1, .6))]; [box((-1.86+i*.115, .35, .88), (.085, .02, 1.1), mat(cs[i % 4+3 if i % 3 else 0]), 0) for i in range(9)]
    table(.75, .55, 1.2, .6, .7); box((.6, .5, .76), (.7, .45, .05), mat('#3f8f9c'), .02); box((1.12, .6, .86), (.12, .3, .22), mat('#2f3b45', .3), .03); box((1.0, .6, 1.02), (.36, .1, .1), mat('#2f3b45', .3), .03); [ball((x, y, .14), r, mat(c)) for x, y, r, c in ((-.45, -.4, .15, '#c8412f'), (-.2, -.55, .12, '#3f8f9c'), (-.62, -.65, .11, '#f7e28a'))]
    cyl((1.75, .9, .5), .02, 1, mat('#7a4d2e'), n=8); ball((1.75, .9, 1.15), .24, mat('#f2e2c2'), (.9, .7, 1.2)); cyl((1.75, .9, .85), .34, .4, mat('#8f5fb0'), .18, n=18); cyl((1.75, .9, .04), .2, .06, mat('#7a4d2e'), n=16); bunting(2.85, ['#c8412f', '#f7e28a', '#3f8f9c'], 1.9, 1.2); stool(.65, -.1, top='#e8a03c'); lamp((.0, -.1, 2.35), pw=75)
def cellar():
    shell('#6a5a56', '#45393c'); tiles('#75686a', '#665a5e')
    for i in range(18): box((R.uniform(-2, 2), 1.38, R.uniform(.3, 2.7)), (R.uniform(.35, .55), .06, .22), mat(R.choice(['#7a6a64', '#5e504e', '#857570'])), .03)
    for x, z in ((-1.65, .42), (-.85, .42), (-1.25, 1.1)): barrel((x, .85, z), .37, .9, '#9a6538', (90, 0, 0)); cyl((x, .37, z), .05, .08, mat('#e0b03c', .3), n=10, rot=(90, 0, 0))
    box((.85, 1.22, 1.15), (1.5, .32, 2.2), mat('#6b4526'), .02)
    for r in range(4):
        z = .3+r*.52; box((.85, 1.08, z+.18), (1.38, .1, .44), mat('#33221c'), .01)
        for i in range(6): c = ['#e0504a', '#f0a030', '#b04a8c', '#7fae4a', '#f7d060'][(i*2+r*3) % 5]; cyl((.27+i*.232, 1.0, z+.1), .085, .24, mat(c, .15, .35), n=14, bevel=.03); cyl((.27+i*.232, 1.0, z+.24), .08, .05, mat('#fff3d6' if i % 2 else '#c8553d'), n=12)
    [ball((-.2+k*.25, 1.0, 2.55-.1*(k % 2)), .15, mat('#f0c860'), (.9, .9, 1.25)) for k in range(0)]; box((1.7, .2, .2), (.5, .5, .4), mat('#9a6538'), .02); [ball((1.6+dx, .15+dy, .45), .09, mat('#c8412f'), n=10) for dx, dy in ((0, 0), (.17, .03), (.07, .15), (.1, -.07))]
    table(.2, -.1, .8, .5, .5); cyl((.1, -.1, .62), .09, .2, mat('#e0504a', .15, .3), n=14); cyl((.4, -.05, .56), .11, .03, mat('#fff3d6'), n=16); lamp((-.1, -.1, 2.35), '#ffba66', 72)
def coop():
    shell('#8fb7c9', '#8a6a40'); [box((-2+i*.4, 1.34, 1.5), (.37, .05, 3), mat('#b9d4dc' if i % 2 else '#a5c6d2'), .01) for i in range(11)]
    [ball((R.uniform(-2, 2), R.uniform(-1.3, 1), .02), R.uniform(.15, .35), mat(R.choice(['#e8c860', '#dcb74c', '#f0d67a'])), (1.5, 1.1, .16), n=12) for _ in range(26)]
    for r in range(2):
        z = .75+r*.72; box((-.9, 1.05, z), (2.2, .6, .06), mat('#9a6538'), .015)
        for i in range(3): x = -1.62+i*.73; box((x+.36, 1.05, z+.3), (.05, .6, .6), mat('#9a6538'), .01); torus((x, .95, z+.1), .2, .08, mat('#e8c860'), n=18, k=8); [ball((x+dx, .92, z+.15), .06, mat('#fff6e6'), (1, 1, 1.25), n=10) for dx in ((-.06, .07) if (i+r) % 2 else ())]
    def hen(x, y, z, s, c, f=1):
        ball((x, y, z+.17*s), .19*s, mat(c), (1.2, .9, .95)); ball((x+f*.19*s, y, z+.36*s), .11*s, mat(c)); cyl((x+f*.31*s, y, z+.35*s), .03*s, .08*s, mat('#e8962e'), .003, n=8, rot=(0, f*90, 0)); [ball((x+f*(.15+k*.05)*s, y, z+.47*s), .035*s, mat('#d6453a'), n=8) for k in range(3)]; ball((x-f*.23*s, y, z+.27*s), .1*s, mat(c), (.8, .6, 1.4), (0, -f*25, 0)); [ball((x+f*.24*s, y+e*.09*s, z+.39*s), .017*s, mat('#2a1d1c'), n=6) for e in (-1, 1)]
    hen(-1.62, .9, .8, 1, '#fff3e0'); hen(-.15, .9, 1.52, 1, '#c98048', -1); hen(.6, .35, 0, 1.15, '#fff3e0', -1); hen(1.35, .8, 0, 1.1, '#c98048'); [hen(x, y, 0, .5, '#f7d84a', f) for x, y, f in ((.15, .1, 1), (.42, -.1, -1), (-.25, .3, 1), (.9, -.05, -1))]
    barrel((1.75, 1.0, .3), .24, .55); box((1.05, 1.0, .1), (.7, .25, .16), mat('#7a4d2e'), .02); box((1.05, 1.0, .17), (.62, .18, .06), mat('#e8c860'), .01); lamp((.2, -.1, 2.35), '#ffdf9a', 78)
def ruin():
    shell('#4a4a5c', '#3d3c4c', '#403f50')
    for i in range(30): rock((R.uniform(-2.1, 2.1), R.uniform(1.2, 1.4), R.uniform(.1, 2.9)), R.uniform(.2, .4), mat(R.choice(['#55546a', '#474659', '#626078'])), i, (1.2, .5, 1))
    for i in range(20): rock((R.uniform(-2, 1.9), R.uniform(-.2, 1.2), .05), R.uniform(.08, .26), mat(R.choice(['#55546a', '#626078', '#6d6b84'])), i+50, (1, 1, .7))
    for i in range(12): x = R.uniform(-2, 2); h = R.uniform(.25, .7); cyl((x, R.uniform(.2, 1.2), 2.9-h/2), .0, h, mat('#a9c9e8', .1), .09, n=8, bevel=0)
    box((-1.3, .6, .25), (.55, .5, .5), mat('#5d4a3e'), .02, (0, 12, 20)); box((-.6, .9, .1), (.9, .1, .08), mat('#5d4a3e'), .01, (0, 0, 30)); torus((1.2, .9, .3), .32, .05, mat('#5d4a3e'), (70, 10, 0)); [ball((R.uniform(-2, 2), R.uniform(-1, 1), .0), R.uniform(.2, .45), mat('#c4d3ea'), (1.4, 1, .2), n=14) for _ in range(9)]
    light((.3, -.6, 2.0), '#ffd9a8', 34); light((-1.2, 0, 1.6), '#8fb0ff', 24)
def hearth():
    F = 5.2; shell('#8a5a4a', '#5d4038', half=F, hole=True)
    for i in range(46): x = R.uniform(-5, 5); z = R.uniform(.2, 2.8); box((x, 1.38, z), (R.uniform(.4, .65), .07, .24), mat(R.choice(['#9a6a56', '#7c4f42', '#a87862', '#8a5a4a'])), .03)
    for s in (-1, 1): [box((s*(.75+(i+.5)*.55), -1.42+(j+.5)*.47, .012), (.52, .44, .03), mat(['#a87a5c', '#966a50', '#b58a68'][(i*2+j) % 3]), .012) for i in range(8) for j in range(6)]
    [box((-.45+i*.45, -1.3+j*.4, .012), (.42, .37, .03), mat('#966a50' if (i+j) % 2 else '#a87a5c'), .012) for i in range(3) for j in range(4)]
    for i in range(16): a = i/16*math.tau; box((math.cos(a)*.8, -.35+math.sin(a)*.62, .17), (.3, .24, .34), mat('#8f8792' if i % 2 else '#7b7380'), .06, (0, 0, math.degrees(a)+90))
    cyl((0, -.35, .1), .72, .16, mat('#3a2320'), n=26, scale=(1, .78, 1)); [ball((R.uniform(-.45, .45), -.35+R.uniform(-.3, .3), .2), .1, mat(R.choice(['#ff7a1e', '#ffb03c']), emit=5), n=8) for _ in range(16)]; [cyl((0, -.35, .3), .075, .95, mat('#5b3826'), n=10, rot=(76, 0, a)) for a in (20, 80, 140)]
    light((0, -.35, .85), '#ff9a42', 190, .3); light((-1.2, -.6, 1.6), '#ffb066', 40, .3); light((1.2, -.6, 1.6), '#ffb066', 40, .3)
    for s in (-1, 1):
        box((s*2.2, .25, .3), (1.3, .36, .1), mat('#8a5a34'), .03); [box((s*2.2+k*.5, .25, .13), (.1, .3, .26), mat('#8a5a34'), .02) for k in (-1, 1)]
        box((s*3.35, 1.28, 1.75), (.8, .05, 1.5), mat('#c8412f'), .015); cyl((s*3.35, 1.23, 1.85), .22, .03, mat('#f7c84a'), n=24, rot=(90, 0, 0)); tube([(s*3.35-.09, 1.2, 1.76), (s*3.35-.02, 1.2, 1.9), (s*3.35+.02, 1.2, 2.05)], .05, mat('#c8412f'), 3, [.9, 1.3, .1]); box((s*3.35, 1.25, 2.53), (.95, .07, .07), mat('#e0b03c', .3), .02)
        lamp((s*2.0, .3, 2.3), pw=52); lamp((s*4.3, .1, 2.2), pw=42)
        barrel((s*4.75, .95, .32), .27, .6); box((s*4.2, 1.05, .25), (.55, .45, .5), mat('#a8703f'), .03); [cyl((s*4.25, .1, .09+k*.15), .075, .7, mat('#9a6538'), n=10, rot=(0, 90, 0)) for k in range(2)]
        box((s*1.35, 1.32, 1.4), (.24, .22, 2.8), mat('#7b7380'), .05)
    bunting(2.9, ['#f7c84a', '#c8412f', '#fff3d6', '#3f8f9c'], 4.9, 1.15, .4)
def gate():
    F = 5.2; shell('#39405c', '#2c3148', '#2f3450', half=F)
    for i in range(60): x = R.uniform(-5.1, 5.1); z = R.uniform(.2, 2.9); (abs(x) > 1.75) and box((x, 1.36, z), (R.uniform(.45, .75), .08, .28), mat(R.choice(['#454d6d', '#3a4160', '#525b7e'])), .03)
    [box((-4.95+(i+.5)*.52, -1.42+(j+.5)*.47, .012), (.5, .44, .03), mat(['#4a5274', '#414867', '#545d82'][(i*2+j) % 3]), .012) for i in range(19) for j in range(6)]
    box((0, 1.33, 1.3), (3.1, .1, 2.6), mat('#05060c'), 0)
    for i in range(11): a = math.pi*i/10; box((math.cos(a)*1.72, 1.1, 1.15+math.sin(a)*1.55), (.42, .4, .36), mat('#6f7898' if i % 2 else '#7f88a8'), .05, (0, -math.degrees(a), 0))
    [box((s*1.72, 1.1, z), (.42, .4, .4), mat('#7f88a8' if k % 2 else '#6f7898'), .05) for s in (-1, 1) for k, z in enumerate((.2, .6, 1.0))]
    for s in (-1, 1):
        for x in (2.5, 4.4): cyl((s*x, .9, 1.45), .24, 2.9, mat('#626b8c'), n=16); cyl((s*x, .9, .12), .34, .24, mat('#7f88a8'), n=16); cyl((s*x, .9, 2.8), .34, .24, mat('#7f88a8'), n=16)
        box((s*3.45, 1.0, .45), (.8, .5, .9), mat('#525b7e'), .05); cyl((s*3.45, .9, 1.0), .28, .2, mat('#c99a3e', .3, 0, .4), .36, n=20)
        [cyl((s*R.uniform(2.0, 5.0), R.uniform(0, 1.2), 2.9-.25), .0, R.uniform(.3, .7), mat('#a9c9e8', .1), .08, n=8, bevel=0) for _ in range(7)]; [ball((s*R.uniform(1.5, 5), R.uniform(-1, 1), 0), R.uniform(.25, .5), mat('#c4d3ea'), (1.5, 1, .2), n=14) for _ in range(6)]
        light((s*3.45, .3, 1.5), '#8fb0ff', 40); light((s*1.5, -.8, 2.2), '#c9b8ff', 30)
def shaft():
    box((0, D-.06, 1.6), (1.2, .12, 3.2), mat('#4d4048'), 0); [box((R.uniform(-.4, .4), 1.38, R.uniform(.2, 3.1)), (R.uniform(.3, .5), .06, .22), mat(R.choice(['#5d4f56', '#6b5a5e', '#4d4048'])), .03) for _ in range(12)]
    box((0, -.45, -.1), (1.2, 2.1, .2), mat('#5b4640'), .01); [box((0, -1.3+i*.4, .012), (1.16, .37, .03), mat('#8a5c3a' if i % 2 else '#7a4f31'), .01) for i in range(5)]
    [box((s*.27, .95, 1.6), (.08, .08, 3.2), mat('#a8703f'), .01) for s in (-1, 1)]; [box((0, .93, .16+k*.32), (.55, .06, .07), mat('#c08a55'), .012) for k in range(10)]
    [box((-.4+i*.4, -D-.01, -.1), (.38, .1, .2), mat(STONE), .03) for i in range(3)]; ball((.42, .9, 2.2), .08, mat('#ffc36b', emit=5), n=12); light((.3, .4, 2.1), '#ffc36b', 26)
def door():
    B, B2, G = mat('#8a6a3a', .35, 0, .5), mat('#6f5430', .4, 0, .5), mat('#e0b85a', .25, 0, .6)
    box((.75, 0, 1.3), (1.48, .16, 2.6), B2, .04); [box((.75, -.06, z), (1.4, .1, .16), B, .03) for z in (.25, 1.3, 2.35)]; [box((x, -.06, 1.3), (.16, .1, 2.5), B, .03) for x in (.12, 1.38)]
    [ball((x, -.12, z), .05, G, n=10) for x in (.12, .75, 1.38) for z in (.25, 1.3, 2.35)]; torus((.3, -.17, 1.05), .13, .03, G, (90, 0, 0)); tube([(.75, -.1, 1.55), (.9, -.12, 1.8), (.72, -.12, 2.12)], .12, G, 3, [1, 1.1, .1]); light((.4, -1.5, 1.8), '#ffd9a8', 50); light((1.2, -1.6, .5), '#8fb0ff', 25)

ROOMS = dict(kitchen=kitchen, forge=forge, library=library, bath=bath, garden=garden, bedroom=bedroom, stage=stage, tea=tea, star=star, tailor=tailor, cellar=cellar, coop=coop, ruin=ruin, hearth=hearth, gate=gate, shaft=shaft, door=door)

def bake(name, out, size, samples):
    t = time.time(); reset(); R.seed(name); ROOMS[name]()
    wide = name in ('hearth', 'gate')
    # 前方補光：讓面對玩家的面不會死黑
    if name != 'door': area((0, -5.5, 3.2), '#ffe6cc' if name not in ('gate', 'ruin', 'star') else '#b9c8ff', 330 if wide else 130, (8 if wide else 4, 3), (68, 0, 0))
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; o = join(ms, name)
    bm = bmesh.new(); bm.from_mesh(o.data)   # 玩家看不到的背面直接刪掉，貼圖空間留給看得到的
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .55], context='FACES'); bm.to_mesh(o.data); bm.free()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, area_weight=.2); bpy.ops.object.mode_set(mode='OBJECT')
    w = size*2 if wide else size
    img = bpy.data.images.new(name, w, size, float_buffer=True)
    for m in o.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'; sc.cycles.max_bounces = 5; sc.cycles.sample_clamp_indirect = 3
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.05, .055, .09, 1)
    sc.render.bake.margin = 6
    bpy.ops.object.bake(type='COMBINED')
    import cv2
    a = np.empty(w*size*4, np.float32); img.pixels.foreach_get(a); a = np.clip(a.reshape(size, w, 4)[::-1, :, :3], 0, None)*.95
    a = a*(1+a/9)/(1+a*.42)*1.18           # 柔和壓亮部
    s = np.where(a <= .0031308, a*12.92, 1.055*np.power(np.maximum(a, 1e-6), 1/2.4)-.055)
    u = (np.clip(s, 0, 1)*255).astype(np.uint8); u = cv2.fastNlMeansDenoisingColored(u, None, 3, 5, 5, 13)
    cv2.imwrite(f'{out}/{name}.jpg', u[:, :, ::-1], [cv2.IMWRITE_JPEG_QUALITY, 86])
    o.data.materials.clear()
    for l in [x for x in bpy.data.objects if x.type == 'LIGHT']: bpy.data.objects.remove(l)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_normals=False, export_animations=False, use_selection=True)
    print(name, len(o.data.polygons), 'faces', os.path.getsize(f'{out}/{name}.glb')//1024, 'KB +', os.path.getsize(f'{out}/{name}.jpg')//1024, 'KB', round(time.time()-t, 1), 's', flush=True)

if __name__ == '__main__':
    out, size, samples = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    for n in (sys.argv[4:] or ROOMS): bake(n, out, size, samples)

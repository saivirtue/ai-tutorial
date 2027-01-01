import sys, numpy as np; from PIL import Image
from sdf import *; from palette import *; from chars import *; import time
T = table()
def img(a, row): r = T[row][a]; A = np.where(a > 0, 255, 0).astype(np.uint8); return np.dstack([r, A]).astype(np.uint8)
def sheet(list_, path, z=6, bg=((58, 62, 72), (58, 40, 34), (116, 170, 92))):
    W = sum(a.shape[1]+4 for a in list_)+4; H = max(a.shape[0] for a in list_)+6
    C = Image.new('RGBA', (W, H*3))
    for row in range(3):
        C.paste(bg[row]+(255,), (0, row*H, W, row*H+H)); x = 4
        for a in list_: im = Image.fromarray(img(a, row)); C.alpha_composite(im, (x, row*H+H-3-a.shape[0])); x += a.shape[1]+4
    C.resize((W*z, H*3*z), 0).save(path)
if __name__ == '__main__':
    t = time.time(); which = sys.argv[1]
    sheet(globals()['demo_'+which](), f'/tmp/art/{which}.png', int(sys.argv[2]) if len(sys.argv) > 2 else 6); print(time.time()-t)

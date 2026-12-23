#!/usr/bin/env python3
"""許願樹（地圖上的一棵、許願畫面的大樹）、抽卡祭壇上公轉的小卡片、可以換的角色。

用法：  LPC_DIR=/某處/LPC SUPERPOWERS_DIR=/某處/superpowers-asset-packs python3 tools/make_wish_tree.py
  LPC Revised：https://github.com/ElizaWy/LPC（OGA-BY 3.0，要標示作者）
  Superpowers Asset Packs（Pixel-boy）：https://github.com/sparklinlabs/superpowers-asset-packs（CC0）
輸出：  assets/lpc/wish-tree.png、assets/lpc/wish-tree-big.png、assets/ui/mini-cards.png、assets/superpowers/hero-*.png 等
"""
import contextlib
import io
import math
import os
import sys
import numpy as np
from scipy import ndimage as ndi
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
with contextlib.redirect_stdout(io.StringIO()):
    import make_lpc_map as L
ROOT = L.ROOT
SP = os.environ.get('SUPERPOWERS_DIR', '/home/claude/ref/superp')
OUT = os.path.join(ROOT, 'assets', 'superpowers')
os.makedirs(OUT, exist_ok=True)
rnd, new, paste = L.rnd, L.new, L.paste
INK = (0x2a, 0x17, 0x22, 255)

# ───────── 葉叢：粉、紫、青、金四種顏色，一片一片畫上去 ─────────
RAMP = {'pink': '5a2350 9a3c6e d3638f f090ae ffc6d3', 'purple': '33235e 57418f 8564c4 ae92e2 dccbf7', 'teal': '14404f 226f76 3ca092 79ccb2 c3efd6', 'gold': '6b351d a3622a d99433 f3c258 fdeaae'}
COLORS = list(RAMP)


RGBS = {c: [tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for v in RAMP[c].split()] for c in COLORS}
# 一片一片的小葉子（1 = 葉子、2 = 葉尖比較亮的一格）
LEAVES = [[(0, 0), (1, 0), (2, 0), (1, 1), (2, 1), (3, 1), (3, 2)], [(3, 0), (2, 0), (1, 0), (2, 1), (1, 1), (0, 1), (0, 2)], [(1, 0), (2, 0), (0, 1), (1, 1), (2, 1), (3, 1), (1, 2), (2, 2)], [(1, 0), (0, 1), (1, 1), (2, 1), (1, 2), (2, 2), (1, 3)]]


def foliage(im, lobes, seed, clip=None, dens=1.0, lift=0.0):
    """樹葉：先鋪一層最暗的葉子，再依光線一層一層往上疊亮的葉子（畫像素樹的標準畫法）。
    lobes：[(中心x, 中心y, 半徑x, 半徑y)]，後面的排前面。每一團上亮下暗，團和團之間自然有陰影"""
    W, H = im.size
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    shade = np.full((H, W), -1.0)
    rs = np.random.RandomState(seed)
    rough = ndi.gaussian_filter(rs.rand(H, W), 2.2); rough = (rough - rough.mean()) / rough.std()
    for cx, cy, rx, ry in sorted(lobes, key=lambda l: l[1] + l[3]):
        u, v = (xx - cx) / rx, (yy - cy) / ry
        r2 = u * u + v * v + rough * .09
        inside = r2 < 1
        lit = .62 - v * .5 - u * .2 - np.clip(r2 - .55, 0, 1) * .55
        shade = np.where(inside, lit, shade)
    top = min(l[1] - l[3] for l in lobes); bot = max(l[1] + l[3] for l in lobes)
    shade = np.where(shade > -1, shade * .95 + .16 - (yy - top) / (bot - top) * .22 + lift, -1)
    if clip is not None:
        shade = np.where(clip, shade, -1)
    hue = lambda x, y: COLORS[int(min(.999, max(0, (L.noise(str(seed) + 'h', x, y, 36) - .5) * 1.7 + .5 + (rs.rand() - .5) * .16)) * 4)]
    px = im.load()
    for lv, th in enumerate((-.9, .2, .42, .62, .82)):
        ys, xs = np.nonzero(shade > th)
        n = int(len(ys) * (.7, .15, .12, .1, .07)[lv] * dens)
        for i in rs.choice(len(ys), n, replace=False) if len(ys) else ():
            x, y = int(xs[i]), int(ys[i])
            col = RGBS[hue(x, y)]
            for dx, dy in LEAVES[rs.randint(4)]:
                X, Y = x + dx - 1, y + dy - 1
                if 0 <= X < W and 0 <= Y < H:
                    px[X, Y] = col[lv]
            if lv and 0 <= y + 2 < H and rs.rand() < .5 and shade[min(H - 1, y + 2), x] > -1:      # 葉子底下一點暗
                px[x, y + 2] = col[max(0, lv - 1)]
    a = np.array(im)                                       # 外圈深色輪廓
    op = a[..., 3] > 0
    rim = op & ~ndi.binary_erosion(op, border_value=1) & (shade > -1)
    a[rim, :3] = (a[rim, :3] * .5).astype('uint8')
    im.paste(Image.fromarray(a, 'RGBA'))


# ───────── 樹幹：一塊實心的形狀，算出每個像素離邊緣多遠、朝哪邊，打上圓弧的光影和樹皮紋 ─────────
BARK = np.array([(0x2a, 0x17, 0x22), (0x45, 0x26, 0x22), (0x62, 0x37, 0x2b), (0x80, 0x4c, 0x37), (0x9e, 0x65, 0x46), (0xbd, 0x85, 0x5c)], float)


def bark(mask):
    """mask：True 是樹。回傳上好色的圖"""
    H, W = mask.shape
    d = ndi.distance_transform_edt(np.pad(mask, 1, mode='edge'))[1:-1, 1:-1]
    sm = ndi.gaussian_filter(d, 2.0)
    gy, gx = np.gradient(sm)
    light = np.clip((gx * .85 + gy * .35), -1, 1)                    # 越往左上的那一側越亮
    ang = ndi.gaussian_filter(np.arctan2(gy, gx), 1)
    yy, xx = np.mgrid[0:H, 0:W]
    # 樹皮紋：沿著樹幹方向拉長的雜訊（橫向變化快、縱向變化慢）
    rs = np.random.RandomState(5)
    v = ndi.zoom(rs.rand(H // 14 + 2, W // 2 + 2), (14, 2), order=1)[:H, :W]
    hz = ndi.zoom(rs.rand(H // 2 + 2, W // 14 + 2), (2, 14), order=1)[:H, :W]
    horiz = np.clip((np.abs(gy) - np.abs(gx)) * 2, 0, 1)
    grain = v * (1 - horiz) + hz * horiz
    lv = 2.7 + light * 1.5 + (grain - .5) * 2.6
    lv = np.where(d < 1.6, 0, np.where(d < 3, np.minimum(lv, 1.6), lv))
    out = np.zeros((H, W, 4), 'uint8')
    out[..., :3] = BARK[np.clip(lv.round(), 0, 5).astype(int)]
    out[..., 3] = mask * 255
    return Image.fromarray(out, 'RGBA')


def limbs(W, H, trunk, boughs, twigs=True):
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    d.polygon(trunk, fill=255)
    for p0, p1, p2, p3, w0, w1 in boughs:
        pts = []
        for i in range(161):
            t = i / 160
            a, b, c, e = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
            x, y = a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1]
            w = w0 + (w1 - w0) * t ** .8
            pts.append((x, y))
            d.ellipse((x - w, y - w, x + w, y + w), fill=255)
        if twigs:
            for t, sg in ((.5, -1), (.72, 1), (.86, -1)):
                x, y = pts[int(t * 160)]
                x2, y2 = pts[int(t * 160) + 5]
                an = math.atan2(y2 - y, x2 - x) + sg * .8
                for k in range(26):
                    w = 3 - k * .08
                    cx, cy = x + math.cos(an) * k, y + math.sin(an) * k
                    d.ellipse((cx - w, cy - w, cx + w, cy + w), fill=255)
    return np.array(im) > 0


# 許願畫面大樹的葉團：(x, y, 半徑)。避開樹幹中間與掛牌的位置
BIG_LOBES = [(-20, -14, 28), (15, -21, 24), (42, -23, 20), (70, -21, 18), (100, -16, 25), (120, -26, 23), (159, -23, 18), (181, -12, 20), (221, -19, 24), (249, -21, 26), (276, -19, 28), (303, -24, 23), (335, -17, 24), (366, -24, 24), (403, -21, 21), (428, -25, 28), (451, -17, 23), (-26, 5, 18), (15, 12, 21), (33, 2, 18), (135, 6, 29), (163, 2, 28), (182, 5, 23), (221, 8, 28), (251, 9, 26), (285, 10, 29), (306, 5, 24), (339, 3, 18), (361, 3, 25), (425, 1, 18), (457, 12, 22), (-17, 38, 22), (10, 37, 18), (69, 37, 24), (96, 39, 19), (214, 30, 25), (281, 38, 29), (398, 38, 27), (465, 37, 26), (-21, 52, 28), (127, 54, 28), (222, 62, 19), (368, 65, 27), (463, 54, 24), (-14, 80, 27), (105, 82, 21), (399, 83, 29), (-20, 110, 18), (11, 109, 21), (33, 114, 20), (91, 116, 18), (405, 115, 27), (459, 110, 28), (45, 131, 21), (100, 138, 18), (421, 158, 25)]


def big_tree():
    """許願畫面：枝條的走向跟以前一樣，所以掛點（treeLayout.js）不用改"""
    W, H = 450, 270
    trunk = [(196 - 14 * k ** 1.6 - 4 * math.sin((150 + k * 120) / 17), 150 + k * 120) for k in [i / 40 for i in range(41)]]
    trunk += [(300 + 22 * k ** 1.6 + 3 * math.sin((150 + k * 120) / 23 + 1), 150 + k * 120) for k in [i / 40 for i in range(40, -1, -1)]]
    boughs = [((204, 176), (150, 150), (70, 130), (-16, 128), 17, 7), ((214, 162), (180, 110), (120, 70), (40, -16), 18, 7), ((240, 156), (236, 100), (220, 50), (196, -16), 15, 6),
              ((262, 156), (272, 100), (292, 50), (318, -16), 15, 6), ((288, 162), (322, 110), (382, 70), (462, -16), 18, 7), ((296, 176), (352, 150), (420, 130), (466, 128), 17, 7)]
    wood = bark(limbs(W, H, trunk, boughs))
    im = new(W, H)
    lobes = [(x, y, r * 1.15, r * .9) for x, y, r in BIG_LOBES]
    foliage(im, [l for i, l in enumerate(lobes) if i % 3 == 0] , 11, lift=-.3)
    im.alpha_composite(wood)
    foliage(im, [l for i, l in enumerate(lobes) if i % 3], 12)
    return im


def map_tree():
    """地圖上的許願樹（192×192，樹根在下緣中間）"""
    W = H = 192
    im = new(W, H)
    paste(im, L.SHADOW.resize((156, 58), Image.NEAREST), 18, 136)
    trunk = [(80, 96), (79, 140), (74, 158), (62, 172), (50, 180), (62, 182), (74, 179), (82, 184), (92, 181), (102, 187), (112, 181), (126, 184), (140, 180), (128, 172), (117, 158), (112, 140), (112, 96)]
    boughs = [((90, 122), (70, 108), (48, 100), (30, 92), 8, 4), ((102, 122), (122, 106), (142, 100), (162, 90), 8, 4), ((94, 112), (92, 90), (80, 60), (70, 40), 8, 4), ((100, 112), (104, 90), (116, 60), (124, 40), 8, 4)]
    wood = bark(limbs(W, H, trunk, boughs, False))
    foliage(im, [(96, 96, 56, 26), (50, 92, 34, 22), (142, 92, 34, 22)], 21, lift=-.35)
    im.alpha_composite(wood)
    foliage(im, [(96, 34, 44, 31), (56, 50, 36, 28), (136, 50, 36, 28), (32, 76, 30, 25), (160, 76, 30, 25), (96, 62, 40, 28), (62, 88, 30, 22), (130, 88, 30, 22), (98, 92, 26, 18)], 23)
    d = ImageDraw.Draw(im)
    for i, (x, y, l) in enumerate(((20, 104, 14), (40, 116, 15), (62, 118, 13), (132, 118, 14), (152, 114, 16), (174, 102, 13))):
        d.line((x, y, x, y + l), fill=INK)
        y += l
        d.rectangle((x - 5, y, x + 5, y + 13), fill=INK)
        d.rectangle((x - 4, y + 1, x + 4, y + 12), fill=[(0xff, 0xdd, 0xe8, 255), (0xe6, 0xda, 0xff, 255), (0xff, 0xf0, 0xc4, 255), (0xd2, 0xf3, 0xe5, 255)][i % 4])
        d.line((x - 4, y + 12, x + 4, y + 12), fill=(0xb0, 0x90, 0xa0, 255))
        for k in (4, 7):
            d.line((x - 2, y + k, x + (2 if k == 4 else 1), y + k), fill=(0x8a, 0x6a, 0x7c, 255))
        d.point((x, y + 2), fill=INK)
    return im


# ───────── 祭壇上公轉的小卡片：每款 5 個寬度（正面 → 側面），翻轉用 ─────────
CW, CH = 20, 28
SWIRL = ['......oooo......', '....ooyyyyo.....', '...oyyo..oyo....', '..oyo......o....', '..oy..oooo......', '.oyo.oywwyo.....', '.oy.oyw..wyo..o.', '.oy.oy.ww.yo..o.', '.o..oy.ww.yo.yo.', '.o..oyw..wyo.yo.', '.....oywwyo.oyo.', '......oooo..yo..', '....o......oyo..', '....oyo..oyyo...', '.....oyyyyoo....', '......oooo......']


def mini_card(kind):
    im = new(CW, CH)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 1, CW - 1, CH - 2), fill=INK); d.rectangle((1, 0, CW - 2, CH - 1), fill=INK)
    rim = {'back': ('#ffe08a', '#f2b84b', '#a8691f'), 'N': ('#e6ecf2', '#a9b4c4', '#6a7488'), 'R': ('#b8e2ff', '#5aa9e6', '#2c649a'), 'SR': ('#e4ccff', '#b388ff', '#6d48bd'), 'SSR': ('#fff2b0', '#f6c453', '#b5762a')}[kind]
    d.rectangle((1, 1, CW - 2, CH - 2), fill=rim[1]); d.line((1, 1, CW - 2, 1), fill=rim[0]); d.line((1, 1, 1, CH - 2), fill=rim[0]); d.line((1, CH - 2, CW - 2, CH - 2), fill=rim[2]); d.line((CW - 2, 2, CW - 2, CH - 2), fill=rim[2])
    d.rectangle((3, 3, CW - 4, CH - 4), fill=INK)
    if kind == 'back':
        d.rectangle((4, 4, CW - 5, CH - 5), fill='#35206b'); d.rectangle((4, 4, CW - 5, 9), fill='#452a87'); d.rectangle((4, CH - 9, CW - 5, CH - 5), fill='#28184f')
        pal = {'o': (0xd9, 0x7a, 0x2b, 255), 'y': (0xff, 0xc0, 0x5a, 255), 'w': (0xff, 0xf0, 0xc8, 255)}
        for y, row in enumerate(SWIRL):
            for x, c in enumerate(row):
                if c in pal and 4 <= x + 2 <= CW - 5:
                    im.putpixel((x + 2, y + 6), pal[c])
        for x in (5, CW - 6):
            for y in (5, CH - 6):
                im.putpixel((x, y), (0xff, 0xe0, 0x8a, 255))
    else:
        d.rectangle((4, 4, CW - 5, CH - 10), fill='#cfe7f5' if kind == 'R' else '#e7dcfb' if kind == 'SR' else '#ffe9b8' if kind == 'SSR' else '#e3e7ee')
        d.rectangle((4, CH - 9, CW - 5, CH - 5), fill='#f3e2bd'); d.line((6, CH - 7, CW - 7, CH - 7), fill='#8a6a5c')
        cx, cy = CW // 2 - 1, 11                             # 中間一顆星
        for y, row in enumerate(['....o....', '...oxo...', 'ooooxoooo', '.oxxxxxo.', '..oxxxo..', '..oxoxo..', '.oxo.oxo.', '.oo...oo.']):
            for x, c in enumerate(row):
                if c != '.':
                    im.putpixel((cx - 3 + x, cy - 3 + y), INK if c == 'o' else tuple(int(rim[1][i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    return im


def cards():
    kinds, widths = ['back', 'N', 'R', 'SR', 'SSR'], [20, 16, 11, 6, 3]
    im = new(CW * len(widths), CH * len(kinds))
    for j, k in enumerate(kinds):
        c = mini_card(k)
        for i, w in enumerate(widths):
            f = c if w == CW else c.resize((w, CH), Image.NEAREST)
            if w <= 6:
                f = new(w, CH); ImageDraw.Draw(f).rectangle((0, 0, w - 1, CH - 1), fill=INK); ImageDraw.Draw(f).rectangle((1, 1, max(1, w - 2), CH - 2), fill='#f2b84b')
            im.paste(f, (i * CW + (CW - w) // 2, j * CH))
    im.save(os.path.join(ROOT, 'assets', 'ui', 'mini-cards.png'))


# ───────── 角色：Pixel-boy 的平面 Q 版小人（CC0）。放大成 32×32，斜線用 EPX 補圓 ─────────
def epx(a):
    w, h = a.size
    o = new(w * 2, h * 2)
    p, q = a.load(), o.load()
    g = lambda x, y: p[min(max(x, 0), w - 1), min(max(y, 0), h - 1)]
    for y in range(h):
        for x in range(w):
            P, A, B, C, D = g(x, y), g(x, y - 1), g(x + 1, y), g(x - 1, y), g(x, y + 1)
            q[2 * x, 2 * y] = A if C == A and C != D and A != B else P
            q[2 * x + 1, 2 * y] = B if A == B and A != C and B != D else P
            q[2 * x, 2 * y + 1] = C if D == C and D != B and C != A else P
            q[2 * x + 1, 2 * y + 1] = D if B == D and B != A and D != C else P
    return o


def clean(im):
    """半透明的殘影拿掉，黑邊換成全站的深色"""
    im = im.convert('RGBA')
    p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = p[x, y]
            p[x, y] = (0, 0, 0, 0) if c[3] < 128 else INK if max(c[:3]) < 12 else c
    return im


HERO = {(68, 49, 49): (74, 62, 112), (36, 28, 27): (43, 35, 72), (186, 78, 37): (255, 212, 170), (158, 30, 33): (235, 148, 120), (30, 146, 57): (92, 164, 232), (20, 83, 91): (50, 104, 168)}
SKINS = {'default': (25, HERO), 'scarf': (25, None), 'plain': (2, None), 'hat': (5, None), 'red': (6, None), 'elder': (9, None), 'mask': (11, None), 'boss': (13, None), 'panda': (14, None), 'blonde': (17, None), 'ice': (19, None), 'bones': (23, None), 'ninja': (24, None), 'dark': (7, None)}


def skins():
    for name, (n, pal) in SKINS.items():
        src = clean(Image.open(os.path.join(SP, 'ninja-adventure', 'characters', f'{n}.png')))
        if pal:
            p = src.load()
            for y in range(src.height):
                for x in range(src.width):
                    c = p[x, y]
                    if c[:3] in pal:
                        p[x, y] = pal[c[:3]] + (c[3],)
        out = new(48 * 4, 48 * 4)
        for r, col in enumerate((1, 2, 0, 3)):               # 原圖的欄是 下、上、左、右 → 改成列 上、左、下、右
            for f in range(4):
                ImageDraw.Draw(out).ellipse((f * 48 + 12, r * 48 + 38, f * 48 + 35, r * 48 + 46), fill=(20, 26, 40, 90))
                out.alpha_composite(epx(src.crop((col * 16, f * 16, col * 16 + 16, f * 16 + 16))), (f * 48 + 8, r * 48 + 12))
        out.save(os.path.join(OUT, f'hero-{name}.png'))


def face(n, name, pal=None):
    """頭像 38×38：黑底去掉"""
    im = Image.open(os.path.join(SP, 'ninja-adventure', 'characters', 'faceset', f'{n}.png')).convert('RGBA')
    ImageDraw.floodfill(im, (0, 0), (0, 0, 0, 0)); ImageDraw.floodfill(im, (37, 0), (0, 0, 0, 0))
    a = np.array(im)
    op = a[..., 3] > 0
    ring = ndi.binary_dilation(op) & ~op
    a[ring] = INK
    Image.fromarray(a, 'RGBA').save(os.path.join(OUT, name + '.png'))


if __name__ == '__main__':
    L.save(map_tree(), 'wish-tree.png')
    L.save(big_tree(), 'wish-tree-big.png')
    cards(); skins(); face(6, 'face-keeper'); face(13, 'face-dealer')

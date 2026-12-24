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


def stand_tree(core, bleed, trunk, boughs, lobes, name, seed):
    """許願畫面：人站在樹前面往上看。core：放得下所有掛牌的範圍（跟 systems/treeLayout.js 的座標對應）；
    bleed：(左右、上、下) 往外多畫多少，螢幕比較寬或比較高時枝葉會一直延伸到畫面外，看不到邊"""
    (cw, chh), (bx, bt, bb) = core, bleed
    W, H = cw + bx * 2, chh + bt + bb
    tr = lambda p: (p[0] + bx, p[1] + bt)
    im = new(W, H)
    gx, gy = tr((cw / 2, chh - 6))
    o = new(W, H); d = ImageDraw.Draw(o)                    # 樹下的影子
    for k, a in ((1.0, 60), (.82, 50), (.62, 40)):
        d2 = new(W, H); ImageDraw.Draw(d2).ellipse((gx - cw * .42 * k, gy - 15 * k, gx + cw * .42 * k, gy + 13 * k), fill=(18, 34, 34, a)); o.alpha_composite(d2)
    im.alpha_composite(o)
    bs = [tuple(tr(p) for p in b_[:4]) + b_[4:] for b_ in boughs]
    wood = bark(limbs(W, H, [tr(p) for p in trunk], bs))
    lb = [tr((x, y)) + (r * 1.15, r * .9) for x, y, r in lobes]
    foliage(im, [l for i, l in enumerate(lb) if i % 3 == 0], seed, lift=-.3)
    im.alpha_composite(wood)
    foliage(im, [l for i, l in enumerate(lb) if i % 3], seed + 1)
    for i in range(26):                                      # 樹根旁的草和花，讓樹長在地上
        k = rnd('rg', seed, i); x = gx + (k - .5) * cw * .8; near = abs(k - .5) < .26
        c = int(rnd('rc', seed, i) * 10)
        t = L.cut(L.FL, 9, 3 + i % 2) if i % 2 or near else L.cut(L.FL, c, 3 + i % 2)
        paste(im, t, x - 16, gy - 22 + rnd('ry', seed, i) * 14)
    L.save(im, name)


def roots(cx, y0, y1, w0, w1):
    """樹幹的輪廓：上面窄、下面張開成幾條樹根"""
    n = 24
    lft = [(cx - (w0 + (w1 - w0) * (i / n) ** 2.6) - 3 * math.sin(i * .9), y0 + (y1 - y0) * i / n) for i in range(n + 1)]
    rgt = [(cx + (w0 + (w1 - w0) * (i / n) ** 2.4) + 3 * math.sin(i * .7 + 1), y0 + (y1 - y0) * i / n) for i in range(n, -1, -1)]
    k = w1 / 6
    toes = [(cx - w1 + k * (i * 12 / 11), y1 + (6 if i % 2 else -3)) for i in range(12)]
    return lft + toes + rgt


def fill_lobes(seed, box_, keep, step=26, r=(17, 30)):
    x0, y0, x1, y1 = box_
    out = []
    for j in range(int((y1 - y0) / step) + 1):
        for i in range(int((x1 - x0) / (step + 4)) + 1):
            x, y = x0 + i * (step + 4) + rnd(seed, i, j) * 18, y0 + j * step + rnd(seed, j, i, 'y') * 14
            if keep(x, y):
                out.append((x, y, r[0] + rnd(seed, i, j, 'r') * (r[1] - r[0])))
    return out


def big_trees():
    # 橫的（電腦、手機橫拿）：450×270，枝條走向跟以前一樣，外面再接出去
    inner = [((204, 176), (150, 150), (70, 130), (-16, 128), 17, 9), ((214, 162), (180, 110), (120, 70), (40, -16), 18, 9), ((240, 156), (236, 100), (220, 50), (196, -16), 15, 8),
             ((262, 156), (272, 100), (292, 50), (318, -16), 15, 8), ((288, 162), (322, 110), (382, 70), (462, -16), 18, 9), ((296, 176), (352, 150), (420, 130), (466, 128), 17, 9)]
    global WIDE_BOUGHS, TALL_BOUGHS
    WIDE_BOUGHS = inner
    # 枝條末端收在樹冠裡：整棵樹看得到完整的輪廓，四周是天空
    outer = [((-16, 128), (-32, 126), (-44, 116), (-54, 102), 9, 3), ((40, -16), (24, -30), (10, -40), (-6, -48), 9, 4), ((196, -16), (190, -34), (184, -46), (178, -58), 8, 4), ((318, -16), (322, -34), (328, -46), (334, -58), 8, 4),
             ((462, -16), (476, -30), (488, -38), (500, -44), 9, 4), ((466, 128), (482, 126), (494, 116), (504, 102), 9, 3)]
    trunk = roots(249, 150, 262, 54, 92)
    dome = lambda cx, cy, rx, ry: (lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1)
    crown = dome(225, 44, 278, 112)
    # 上半部拉高成一整個圓圓的樹冠，直接長出畫面上緣（只看得到下半圈，才不會扁扁的）
    high = dome(225, 44, 282, 300)
    ex = fill_lobes('exl', (-70, -256, 520, 130), lambda x, y: (crown(x, y) if y > 20 else high(x, y)) and not (-14 < x < 464 and y > -10) and y < 112)
    stand_tree((450, 270), (190, 280, 16), trunk, inner + outer, [l for l in BIG_LOBES if crown(l[0], l[1])] + ex + [(x, y, 25) for x, y in ((-56, 100), (-38, 88), (-4, -46), (14, -50), (30, -60), (-22, -28), (500, -40), (482, -52), (466, -58), (510, -20), (508, 98), (490, 86))] + [(x, y, 24) for x, y in ((-54, 110), (506, 108), (-8, -52), (504, -48))], 'tree-wide.png', 31)
    # 直的（手機直拿）：270×430，樹比較高，枝條一層一層往兩邊伸
    bt = [((112, 330), (92, 300), (50, 276), (-14, 268), 14, 7), ((158, 330), (180, 298), (224, 282), (284, 276), 14, 7), ((118, 300), (96, 240), (56, 196), (-14, 176), 14, 7), ((152, 300), (176, 240), (216, 198), (284, 184), 14, 7),
          ((126, 280), (112, 200), (72, 120), (-14, 84), 14, 6), ((146, 280), (160, 200), (206, 128), (284, 92), 14, 6), ((132, 270), (128, 180), (112, 80), (96, -16), 12, 7), ((140, 270), (146, 180), (166, 80), (184, -16), 12, 7)]
    TALL_BOUGHS = bt
    ot = [((96, -16), (92, -26), (88, -34), (84, -42), 7, 4), ((184, -16), (188, -26), (192, -34), (196, -42), 7, 4)]
    low, high2 = dome(135, 92, 172, 150), dome(135, 92, 176, 330)
    crown2 = lambda x, y: low(x, y) if y > 60 else high2(x, y)
    def keep(x, y):
        if not crown2(x, y) and not (y > 190 and (-34 < x < 14 or 256 < x < 304) and y < 285): return False
        if y < 52: return True
        side = min(abs(x), abs(270 - x)) if 0 <= x <= 270 else 0
        bough = min(abs(y - (178 - (x < 135) * 6)), abs(y - 88), abs(y - 270))
        return (side < 26 and bough < 26) or (not -10 < x < 280 and y < 300 and rnd('kp', int(x // 28), int(y // 26)) < .72)
    lb = fill_lobes('tall', (-60, -246, 330, 300), keep, 27, (17, 28))
    stand_tree((270, 430), (150, 270, 16), roots(135, 262, 422, 26, 62), bt + ot, lb, 'tree-tall.png', 41)
    # 直式的掛點：從每根枝條的下緣取
    for bi, ts in ((4, (.55, .85)), (5, (.6, .88)), (2, (.5, .82)), (3, (.55, .86)), (0, (.55, .9)), (1, (.6, .9)), (6, (.72,)), (7, (.66,))):
        p0, p1, p2, p3, w0, w1 = bt[bi]
        for t in ts:
            x, y = [(1 - t) ** 3 * p0[k] + 3 * t * (1 - t) ** 2 * p1[k] + 3 * t * t * (1 - t) * p2[k] + t ** 3 * p3[k] for k in (0, 1)]
            print('  { x: %d, y: %d, len: 12 },' % (round(x * 2), round((y + (w0 + (w1 - w0) * t ** .8) * .7) * 2)))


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
        c = RGBS[COLORS[i % 4]]
        if i % 3 != 2:                                       # 木頭繪馬：屋頂形的上緣、彩色繩結
            d.polygon([(x - 6, y + 4), (x, y), (x + 6, y + 4), (x + 6, y + 13), (x - 6, y + 13)], fill=INK)
            d.polygon([(x - 5, y + 5), (x, y + 2), (x + 5, y + 5), (x + 5, y + 12), (x - 5, y + 12)], fill=PLANK[4])
            d.line((x - 5, y + 4, x, y + 1), fill=PLANK[1]); d.line((x, y + 1, x + 5, y + 4), fill=PLANK[1]); d.line((x - 5, y + 12, x + 5, y + 12), fill=PLANK[2])
            d.line((x - 3, y + 7, x + 2, y + 7), fill=PLANK[1]); d.line((x - 3, y + 9, x + 3, y + 9), fill=PLANK[1])
            d.rectangle((x - 1, y, x + 1, y + 2), fill=c[2])
        else:                                                # 紙籤：直的色紙
            d.rectangle((x - 4, y, x + 4, y + 15), fill=INK); d.rectangle((x - 3, y + 1, x + 3, y + 14), fill=c[4]); d.line((x - 3, y + 14, x + 3, y + 14), fill=c[2]); d.line((x - 3, y + 1, x + 3, y + 1), fill=c[3]); d.line((x, y + 4, x, y + 11), fill=c[1])
    return im


# ───────── 許願牌：網站是木頭繪馬（屋頂形的木牌），訪客的願望是直式紙籤；繩子、繩結和一小撮葉子把它綁在枝條上 ─────────
EMA = (54, 58)            # 繪馬、紙籤的大小（樹的像素），跟 systems/treeLayout.js 的 EMA_*、SLIP_*（× 2）一致
SLIP = (12, 38)


def grain(w, h, seed, base=.62):
    """木板的面：橫向的年輪紋"""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    rs = np.random.RandomState(seed)
    n = ndi.zoom(rs.rand(h // 2 + 2, w // 9 + 2), (2, 9), order=1)[:h, :w]
    v = base + (n - .5) * .22 + .05 * np.sin(yy * 1.1 + np.sin(xx * .12 + seed) * 1.6) - yy / h * .06
    return Image.fromarray(np.array(PLANK, 'uint8')[np.clip(v * 6, 0, 5).astype(int)], 'RGBA')


def flower(im, x, y, c):
    """別在牌子頂端的一朵小花：五片花瓣、金色花心，旁邊兩片綠葉"""
    d = ImageDraw.Draw(im)
    lf = [(0x23, 0x5c, 0x34, 255), (0x55, 0x9a, 0x44, 255), (0x9c, 0xcc, 0x5c, 255)]
    for sg in (-1, 1):
        d.polygon([(x + sg * 3, y + 1), (x + sg * 7, y - 2), (x + sg * 11, y + 1), (x + sg * 7, y + 4)], fill=lf[1], outline=INK); d.line((x + sg * 4, y + 1, x + sg * 9, y + 1), fill=lf[2] if sg < 0 else lf[0])
    P = [(0, -4), (4, -1), (3, 4), (-3, 4), (-4, -1)]
    for dx, dy in P: d.ellipse((x + dx - 3, y + dy - 3, x + dx + 3, y + dy + 3), fill=INK)
    for dx, dy in P: d.ellipse((x + dx - 2, y + dy - 2, x + dx + 2, y + dy + 2), fill=c[3])
    for dx, dy in P: d.rectangle((x + dx - 1, y + dy - 1, x + dx, y + dy), fill=c[4])
    d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=GOLDS[2]); d.point((x + 1, y + 1), fill=GOLDS[1])


def ema(col):
    w, h = EMA
    im = new(w, h)
    c = RGBS[col]
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([(1, 14), (w // 2 - 1, 2), (w // 2, 2), (w - 2, 14), (w - 2, h - 2), (1, h - 2)], fill=255)
    im.paste(grain(w, h, COLORS.index(col) + 3), (0, 0), m)
    d = ImageDraw.Draw(im)
    for x0, y0, x1, y1 in ((1, 14, w // 2 - 1, 2), (w // 2, 2, w - 2, 14)):      # 屋簷：細細的深色木條
        for k, cc in ((0, PLANK[2]), (1, PLANK[1])): d.line((x0, y0 + k, x1, y1 + k), fill=cc)
    d.line((1, h - 2, w - 2, h - 2), fill=PLANK[2]); d.line((w - 2, 16, w - 2, h - 2), fill=PLANK[2]); d.line((1, 16, 1, h - 3), fill=PLANK[5])
    d.rectangle((4, 19, w - 5, h - 5), fill=PLANK[5], outline=c[3])               # 寫字的地方：刨平的淺色木面、一圈細細的彩線
    for i in range(12):
        x, y = 6 + int(rnd('eg', col, i) * 36), 21 + int(rnd('ef', col, i) * 30); d.line((x, y, x + 3 + int(rnd('el', col, i) * 5), y), fill=(0xf5, 0xda, 0xab, 255))
    a = np.array(im); op = a[..., 3] > 0; ring = ndi.binary_dilation(op) & ~op; a[ring] = INK; im = Image.fromarray(a, 'RGBA').copy()
    flower(im, w // 2 - 1, 9, c)
    return im


def slip(col):
    """訪客的願望：細長的紙籤，顏色淡、只有幾道墨痕，不搶繪馬的風采"""
    w, h = SLIP
    im = new(w, h); d = ImageDraw.Draw(im)
    c = RGBS[col]
    mixc = lambda a_, k: tuple(int(v + (255 - v) * k) for v in a_[:3]) + (255,)
    edge = tuple(int(v * .62) for v in c[2][:3]) + (255,)
    d.rectangle((1, 2, w - 2, h - 1), fill=edge); d.rectangle((2, 3, w - 3, h - 2), fill=mixc(c[4], .25)); d.rectangle((2, 3, w - 3, 5), fill=c[3]); d.line((2, h - 2, w - 3, h - 2), fill=c[3]); d.line((w - 3, 6, w - 3, h - 3), fill=c[4])
    y = 9
    for i in range(9):                                                            # 遠看像字的墨痕
        n = 1 + int(rnd('sl', col, i) * 3)
        if y + n > h - 5: break
        d.line((5, y, 5, y + n - 1), fill=mixc(c[1], .3)); d.point((6, y), fill=mixc(c[1], .45)); y += n + 1
    d.point((w // 2 - 1, 3), fill=edge); d.point((w // 2, 3), fill=edge)
    return im


GOLDS = [(0xa8, 0x69, 0x1f, 255), (0xd9, 0x95, 0x2f, 255), (0xff, 0xe0, 0x8a, 255)]
PLANK = [tuple(int(v[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for v in '6a3f2c 8f5a3c b98255 dcae78 efcd99 fbe6bd'.split()]


def plaques():
    U = os.path.join(ROOT, 'assets', 'open')
    os.makedirs(U, exist_ok=True)
    cols = ['pink', 'purple', 'teal', 'gold']
    for i in range(4):
        ema(cols[i]).save(os.path.join(U, f'ema-{i}.png')); slip(cols[i]).save(os.path.join(U, f'slip-{i}.png'))
        k = new(20, 12); d = ImageDraw.Draw(k)                                    # 綁在枝條上的繩結
        for y in (2, 5): d.line((4, y + 1, 15, y), fill=INK, width=3); d.line((4, y + 1, 15, y), fill=ROPE[2]); d.point((8, y), fill=ROPE[3])
        d.rectangle((8, 4, 11, 9), fill=INK); d.rectangle((9, 5, 10, 8), fill=ROPE[3]); k.save(os.path.join(U, f'knot-{i}.png'))
    lv = new(8 * 4, 8); d = ImageDraw.Draw(lv)                                    # 被風吹走的葉子
    for i, col in enumerate(cols):
        c = RGBS[col]; x = i * 8
        for y, a_, b_ in ((1, 4, 6), (2, 3, 6), (3, 2, 6), (4, 2, 5), (5, 2, 4)): d.line((x + a_, y, x + b_, y), fill=c[3])
        d.line((x + 3, 5, x + 6, 2), fill=c[2]); d.line((x + 3, 2, x + 4, 1), fill=c[4]); d.point((x + 1, 6), fill=c[1])
    lv.save(os.path.join(U, 'wind-leaves.png'))
    r = new(4, 6); d = ImageDraw.Draw(r); d.rectangle((0, 0, 3, 5), fill=INK)      # 麻繩：斜斜的捻紋，上下可以一直接
    for y in range(6): r.putpixel((1, y), ROPE[3] if y % 3 == 0 else ROPE[2]); r.putpixel((2, y), ROPE[2] if y % 3 == 1 else ROPE[1])
    r.save(os.path.join(U, 'rope.png'))
    # 拿在眼前的大木牌：上緣、中間（可以往下重複）、下緣
    W = 168
    g = grain(W, 96, 21); face = new(W, 96); face.paste(g, (0, 0)); face.alpha_composite(Image.new('RGBA', (W, 96), PLANK[4][:3] + (120,))); d = ImageDraw.Draw(face)
    for x, c in ((0, INK), (1, PLANK[5]), (2, PLANK[4]), (W - 3, PLANK[2]), (W - 2, PLANK[1]), (W - 1, INK)): d.line((x, 0, x, 96), fill=c)
    face.save(os.path.join(U, 'held-mid.png'))
    top = new(W + 12, 44); m = Image.new('L', top.size, 0); mid = (W + 12) // 2
    ImageDraw.Draw(m).polygon([(6, 34), (mid, 8), (W + 5, 34), (W + 5, 44), (6, 44)], fill=255); tg = new(W + 12, 44); tg.paste(grain(W + 12, 44, 22), (0, 0)); top.paste(tg, (0, 0), m); d = ImageDraw.Draw(top)
    for x0, y0, x1, y1 in ((0, 34, mid, 6), (mid, 6, W + 11, 34)):
        for k, c in enumerate((INK, PLANK[3], PLANK[2], PLANK[1], PLANK[1], PLANK[0], INK)): d.line((x0, y0 + k, x1, y1 + k), fill=c)
    d.line((6, 40, 6, 44), fill=INK); d.line((W + 5, 40, W + 5, 44), fill=INK)
    top.save(os.path.join(U, 'held-top.png'))
    b = new(W, 7); d = ImageDraw.Draw(b)
    for y, c in enumerate((PLANK[2], PLANK[1], PLANK[1], PLANK[0], INK)): d.line((0, y, W, y), fill=c)
    d.rectangle((0, 0, 0, 4), fill=INK); d.rectangle((W - 1, 0, W - 1, 4), fill=INK); d.line((3, 5, W - 4, 5), fill=(30, 12, 30, 90)); d.line((3, 6, W - 4, 6), fill=(30, 12, 30, 90))
    b.save(os.path.join(U, 'held-bottom.png'))


ROPE = [(0x6b, 0x45, 0x2c, 255), (0x9a, 0x6a, 0x40, 255), (0xc9, 0x9a, 0x5e, 255), (0xf0, 0xcf, 0x94, 255)]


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


# 原圖只畫到腰（在原本的遊戲裡是蹲低的小人），站在草地上會像陷進地裡，所以補上腰、腿和鞋子。每款的 (褲子, 褲子暗面, 鞋)
LEGS = {'default': ((62, 66, 118), (44, 46, 88), (128, 78, 52)), 'scarf': ((58, 62, 84), (42, 44, 62), (104, 62, 42)), 'plain': ((64, 54, 70), (46, 38, 52), (150, 86, 50)), 'hat': ((150, 30, 90), (108, 20, 68), (90, 54, 40)),
        'red': ((54, 124, 152), (38, 92, 118), (120, 70, 46)), 'elder': ((172, 32, 62), (126, 20, 48), (92, 60, 46)), 'mask': ((70, 76, 82), (50, 54, 60), (200, 206, 212)), 'boss': ((58, 54, 66), (42, 38, 48), (34, 28, 34)),
        'panda': ((122, 76, 46), (90, 54, 34), (70, 44, 34)), 'blonde': ((96, 70, 154), (70, 50, 116), (222, 160, 60)), 'ice': ((98, 78, 176), (72, 56, 132), (236, 240, 248)), 'bones': ((206, 214, 220), (150, 160, 170), (232, 238, 242)),
        'ninja': ((132, 28, 98), (96, 18, 72), (226, 60, 92)), 'dark': ((66, 80, 74), (48, 58, 54), (40, 46, 44))}


def with_legs(src, view, f, pal):
    """16×16 的上半身 → 16×23 的全身。view：up / left / down / right；f：第幾格（1、3 是跨步）"""
    pants, shade, shoe = [c + (255,) for c in pal]
    im = new(16, 23)
    d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, c: d.rectangle((x0, y0, x1, y1), fill=c)
    def leg(x0, x1, y1, c):                                    # 一條腿：外框、褲管、鞋
        R(x0 - 1, 16, x1 + 1, y1 + 1, INK); R(x0, 16, x1, y1 - 2, c); R(x0, y1 - 1, x1, y1, shoe)
    if view in ('up', 'down'):
        a, b = (19, 21) if f == 1 else (21, 19) if f == 3 else (21, 21)
        leg(4, 7, a, pants); leg(8, 11, b, pants)
        R(3, 15, 12, 17, INK); R(4, 15, 11, 17, pants)          # 腰
        R(7, 18, 8, min(a, b), INK) if f in (0, 2) else R(7 if a < b else 8, 18, 7 if a < b else 8, 21, INK)
        R(10, 16, 11, 17, shade)
    else:
        s = -1 if view == 'left' else 1
        if f in (0, 2):
            leg(6, 9, 21, pants); R(6 if s > 0 else 9, 16, 6 if s > 0 else 9, 19, shade)
        else:                                                  # 前後跨開，遠的那條腿比較暗
            fw, bk = (8, 11), (4, 7)
            if s < 0: fw, bk = bk, fw
            near, far = (fw, bk) if f == 1 else (bk, fw)
            leg(*far, 20, shade); leg(*near, 21, pants)
        R(4, 15, 11, 16, INK); R(5, 15, 10, 16, pants)
    for x in range(16):                                        # 垂在旁邊的手：下緣補上外框
        if src.getpixel((x, 15))[3] and src.getpixel((x, 15)) != INK and not im.getpixel((x, 16))[3]:
            im.putpixel((x, 16), INK)
    im.alpha_composite(src)
    return im


def skins():
    """每格 48×56，人物 32×46，腳底在 y=52"""
    for name, (n, pal) in SKINS.items():
        src = clean(Image.open(os.path.join(SP, 'ninja-adventure', 'characters', f'{n}.png')))
        if pal:
            p = src.load()
            for y in range(src.height):
                for x in range(src.width):
                    c = p[x, y]
                    if c[:3] in pal:
                        p[x, y] = pal[c[:3]] + (c[3],)
        out = new(48 * 4, 56 * 4)
        for r, (col, view) in enumerate(((1, 'up'), (2, 'left'), (0, 'down'), (3, 'right'))):   # 原圖的欄是 下、上、左、右 → 改成列 上、左、下、右
            for f in range(4):
                ImageDraw.Draw(out).ellipse((f * 48 + 12, r * 56 + 46, f * 48 + 35, r * 56 + 54), fill=(20, 26, 40, 90))
                body = with_legs(src.crop((col * 16, f * 16, col * 16 + 16, f * 16 + 16)), view, f, LEGS[name])
                out.alpha_composite(epx(body), (f * 48 + 8, r * 56 + 6))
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


def more_spots():
    """願望紙籤的掛點：沿著每根枝條的下緣找，避開已經有的牌子。印出來貼到 systems/treeLayout.js 的 *_MORE"""
    import re
    src = open(os.path.join(ROOT, 'js', 'systems', 'treeLayout.js')).read()
    for name, (W, H), bs in (('ANCHORS', (450, 270), WIDE_BOUGHS), ('TALL_ANCHORS', (270, 430), TALL_BOUGHS)):
        block = src[src.index('const %s = ' % name):]; block = block[:block.index(']);')]
        old = [tuple(int(v) / 2 for v in m) for m in re.findall(r'x: (\d+), y: (\d+), len: (\d+)', block)]
        rects = [(x - (29 if i < 4 else 9), y - 4, x + (29 if i < 4 else 9), y + l + (60 if i < 4 else 41)) for i, (x, y, l) in enumerate(old)]
        out = []
        for k in range(4000):
            b = bs[int(rnd('ms', name, k) * len(bs))]; t = .3 + .65 * rnd('mt', name, k)
            p0, p1, p2, p3, w0, w1 = b
            x, y = [(1 - t) ** 3 * p0[i] + 3 * t * (1 - t) ** 2 * p1[i] + 3 * t * t * (1 - t) * p2[i] + t ** 3 * p3[i] for i in (0, 1)]
            y += (w0 + (w1 - w0) * t ** .8) * .7; l = 4 + rnd('ml', name, k) * 12
            r = (x - 9, y - 4, x + 9, y + l + 41)
            if x < 8 or x > W - 8 or y < 4 or r[3] > H - 6 or any(r[0] < q[2] and q[0] < r[2] and r[1] < q[3] and q[1] < r[3] for q in rects): continue
            rects.append(r); out.append('{ x: %d, y: %d, len: %d }' % (round(x) * 2, round(y) * 2, round(l) * 2))
            if len(out) >= 18: break
        print(name, len(out)); print('  ' + ', '.join(out))


if __name__ == '__main__':
    L.save(map_tree(), 'wish-tree.png')
    big_trees(); plaques(); more_spots()
    cards(); skins(); face(6, 'face-keeper'); face(13, 'face-dealer')

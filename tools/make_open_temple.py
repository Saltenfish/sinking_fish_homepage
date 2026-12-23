#!/usr/bin/env python3
"""召喚神殿遺跡與地圖上的小物件（告示牌、釣點牌、路燈、供奉台、菜圃、木橋、魚缸…）、物品圖示、獎盃。

用法：  LPC_DIR=… SUPERPOWERS_DIR=… python3 tools/make_open_temple.py     （來源與授權見 assets/CREDITS.md）
遺跡讀 js/data/maps/town.js 的 RUINS 與 TEMPLE_STAIRS；改了表就重跑。輸出到 assets/open/、assets/items/、assets/rooms/trophy-*.png
"""
import json
import math
import os
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_open_rooms as R  # noqa: E402
M, L, ROOT, INK = R.M, R.L, R.ROOT, R.INK
new, paste, sheet, rnd, ramp, box, cyl, ball, shaded = L.new, L.paste, L.sheet, L.rnd, R.ramp, R.box, R.cyl, R.ball, R.shaded
WOOD, GOLD, RED, FELT, NAVY = R.WOOD, R.GOLD, R.RED, R.FELT, R.NAVY
OUT = os.path.join(ROOT, 'assets', 'open')
os.makedirs(OUT, exist_ok=True)
T = 32
STONE = ramp('4a4250 6e6470 958680 c4b49c dcd0b4 f4efda')
MARBLE = ramp('8c8498 aaa2b4 c8c1ce e2dde6 f4f1f6 ffffff')
GREEN = ramp('173d2a 1f5a34 347a3c 559a44 82bb52 b8dc74')
GEM = ramp('3c2870 5b3aa8 7d5ce0 a98af5 d0bcff ffffff')
SOIL = ramp('3a2018 553022 74452e 90603c ad7e50 c99c68')


def save(im, name, d=OUT):
    im.save(os.path.join(d, name + '.png'))


def ground_shadow(im, cx, cy, rx, ry, a=95):
    o = new(*im.size); ImageDraw.Draw(o).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(20, 26, 40, a)); o.alpha_composite(im); im.paste(o, (0, 0))


def leaves(im, pts, seed=1, r=GREEN):
    """一小片一小片的藤葉"""
    rs = np.random.RandomState(seed); px = im.load()
    for x, y, n in pts:
        for i in range(n):
            X, Y = int(x + rs.randn() * 3.2), int(y + rs.randn() * 2.6)
            c = r[1 + min(4, int(rs.rand() * 3 + (i / n) * 2))]
            for dx, dy in M.LEAVES[rs.randint(4)][:5]:
                if 0 <= X + dx < im.width and 0 <= Y + dy < im.height:
                    px[X + dx, Y + dy] = c


def outline(im, c=INK):
    a = np.array(im); op = a[..., 3] > 128
    ring = M.ndi.binary_dilation(op) & ~op
    a[ring] = c
    return Image.fromarray(a, 'RGBA').copy()


# ─────────────── 遺跡 ───────────────
def temple():
    t = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "const m=await import('./js/data/maps/town.js');console.log(JSON.stringify({r:m.RUINS,o:m.RUINS_ORIGIN,s:m.TEMPLE_STAIRS,rows:m.town.rows}))"], cwd=ROOT))
    X0, Y0, W, H = 9, 0, 22, 14
    ch = lambda x, y: t['rows'][y][x] if 0 <= y < 30 and 0 <= x < 50 else '#'
    im = new(W * T, H * T)
    d = ImageDraw.Draw(im)
    TILE, WALL, STEP = 'Structure/Floor/Tile C.png', 'Structure/Walls/Jagged Stone Walls.png', 'Structure/Stairs/Short Steps A.png'
    P = lambda x, y: ch(x, y) == 'P'
    pos = lambda x, y: ((x - X0) * T, (y - Y0) * T)
    # 影子
    for y in range(H):
        for x in range(X0, X0 + W):
            if ch(x, y) in 'FS':
                a, b = pos(x, y); im.alpha_composite(Image.new('RGBA', (T + 8, 12), (20, 34, 30, 110)), (a, b + 26))
            if P(x, y) and not P(x + 1, y):
                a, b = pos(x + 1, y); im.alpha_composite(Image.new('RGBA', (9, T), (20, 34, 30, 110)), (a, b + 8))
    # 頂面：磨損的石磚
    for y in range(H):
        for x in range(X0, X0 + W):
            if not P(x, y):
                continue
            a, b = pos(x, y); k = rnd('tl', x, y)
            tl = sheet(TILE).crop(((k > .55) * 32, (rnd('tm', x, y) > .3) * 32, (k > .55) * 32 + 32, (rnd('tm', x, y) > .3) * 32 + 32))
            im.paste(tl, (a, b))
            v = rnd('tv', x, y)                               # 每塊深淺略有不同
            if v < .3:
                im.alpha_composite(Image.new('RGBA', (30, 30), (92, 70, 78, 26)), (a + 1, b + 1))
            elif v > .82:
                im.alpha_composite(Image.new('RGBA', (30, 30), (255, 250, 220, 34)), (a + 1, b + 1))
            if rnd('cr', x, y) < .3:                          # 裂縫
                cx, cy = a + 6 + rnd('c1', x, y) * 12, b + 5 + rnd('c2', x, y) * 8
                for s in range(9 + int(rnd('c3', x, y) * 7)):
                    d.point((cx, cy), fill=STONE[1]); d.point((cx + 1, cy), fill=STONE[4]); cx += 1 if rnd('c4', x, y, s) < .6 else 0; cy += 1
            if rnd('ms', x, y) < .16:
                leaves(im, [(a + 4 + rnd('m1', x, y) * 24, b + 4 + rnd('m2', x, y) * 24, 7)], x * 31 + y)
    # 地上的金色、紫色法陣線（以召喚台為中心，有些段落已經磨掉）
    cx, cy = (20 - X0) * T, (6 - Y0) * T
    for rx, ry, c, w, seed in ((124, 88, GOLD[3], 2, 'g'), (118, 84, GOLD[1], 1, 'g'), (92, 64, GEM[2], 2, 'v')):
        for i in range(720):
            an = i / 720 * 2 * math.pi
            if rnd('gap' + seed, i // 45) < .28:
                continue
            x, y = int(cx + math.cos(an) * rx), int(cy + math.sin(an) * ry)
            if P(X0 + x // T, Y0 + y // T):
                d.rectangle((x, y, x + w - 1, y + w - 1), fill=c)
    # 邊緣的收邊石
    for y in range(H):
        for x in range(X0, X0 + W):
            if not P(x, y):
                continue
            a, b = pos(x, y)
            for cond, xy, hi in ((not P(x, y - 1), (a, b, a + 31, b + 6), 'h'), (not P(x, y + 1), (a, b + 25, a + 31, b + 31), 'h'), (not P(x - 1, y), (a, b, a + 6, b + 31), 'v'), (not P(x + 1, y), (a + 25, b, a + 31, b + 31), 'v')):
                if cond:
                    x0, y0, x1, y1 = xy
                    d.rectangle(xy, fill=STONE[4]); d.line((x0, y0, x1, y0) if hi == 'h' else (x0, y0, x0, y1), fill=STONE[5])
                    d.line((x0, y1, x1, y1) if hi == 'h' else (x1, y0, x1, y1), fill=STONE[2])
                    if hi == 'h': d.line((x0 + int(rnd('j', x, y) * 24) + 4, y0, x0 + int(rnd('j', x, y) * 24) + 4, y1), fill=STONE[2])
                    else: d.line((x0, y0 + int(rnd('j', x, y) * 24) + 4, x1, y0 + int(rnd('j', x, y) * 24) + 4), fill=STONE[2])
    for y in range(H):
        for x in range(X0, X0 + W):
            if not P(x, y):
                continue
            a, b = pos(x, y)
            if not P(x, y - 1): d.line((a, b, a + 31, b), fill=INK)
            if not P(x - 1, y): d.line((a, b, a, b + 31), fill=INK)
            if not P(x + 1, y): d.line((a + 31, b, a + 31, b + 31), fill=INK)
    # 正面的石牆與台階
    st = t['s']
    for y in range(H):
        for x in range(X0, X0 + W):
            c = ch(x, y)
            if c == 'F':
                a, b = pos(x, y)
                im.paste(sheet(WALL).crop(((x * 32) % 96, 12, (x * 32) % 96 + 32, 34)), (a, b)); im.paste(sheet(WALL).crop(((x * 32) % 96, 84, (x * 32) % 96 + 32, 96)), (a, b + 20))
                im.alpha_composite(Image.new('RGBA', (32, 5), (40, 24, 40, 120)), (a, b)); im.alpha_composite(Image.new('RGBA', (32, 32), (60, 40, 60, 30)), (a, b)); d.line((a, b, a + 31, b), fill=INK); d.line((a, b + 31, a + 31, b + 31), fill=INK)
                if ch(x - 1, y) not in 'FSP': d.line((a, b, a, b + 31), fill=INK)
                if ch(x + 1, y) not in 'FSP': d.line((a + 31, b, a + 31, b + 31), fill=INK)
                if rnd('iv', x, y) < .4:
                    q = a + 6 + rnd('i1', x, y) * 20
                    leaves(im, [(q, b - 2, 10), (q + 1, b + 6, 12), (q - 1, b + 14, 9), (q + 2, b + 20, 5)], x * 7 + y)
            if c == 'S':
                a, b = pos(x, y)
                s2 = sheet(STEP).crop((0, 64, 32, 88))
                im.paste(s2.crop((0, 0, 32, 24)), (a, b)); im.paste(sheet(STEP).crop((0, 80, 32, 88)), (a, b + 24))
                d.line((a, b, a + 31, b), fill=STONE[2])
    if st:                                                    # 台階兩側的矮柱
        y = next(yy for yy in range(H) if ch(st[0], yy) == 'S')
        for x in (st[0], st[-1] + 1):
            a, b = pos(x, y)
            box(im, a - 6, b - 8, a + 5, b + 31, STONE, .52, bev=1); box(im, a - 8, b - 12, a + 7, b - 5, STONE, .74, bev=1)
    # 斷牆：上緣崩得高高低低，看得到牆頂
    seen = set()
    for y in range(H):
        for x in range(X0, X0 + W):
            if ch(x, y) != 'R' or (x, y) in seen:
                continue
            n = 1
            while ch(x + n, y) == 'R': n += 1
            m = 1
            while all(ch(x + i, y + m) == 'R' for i in range(n)): m += 1
            seen |= {(x + i, y + j) for i in range(n) for j in range(m)}
            a, b = pos(x, y); w, h = n * T, m * T
            hh = 40
            y1 = b + h - 1
            im.alpha_composite(Image.new('RGBA', (w + 6, 9), (20, 34, 30, 110)), (a + 2, y1 - 4))
            top = [int(L.noise('bw', x * 32 + i, y, 9) * 13) for i in range(w)]
            depth = 10 + (m - 1) * 24
            wl = new(w, hh)
            for i in range(0, w, 32):
                wl.paste(sheet(WALL).crop(((i + x * 32) % 64, 28, (i + x * 32) % 64 + 32, 28 + hh - 12)), (i, 0)); wl.paste(sheet(WALL).crop((i % 64, 84, i % 64 + 32, 96)), (i, hh - 12))
            for i in range(w):
                q = top[i // 3 * 3]
                yt = y1 - hh + 1 + q
                X = a + i
                for k in range(depth):                        # 牆頂（亮）
                    if 0 <= yt - depth + k < im.height: im.putpixel((X, yt - depth + k), STONE[4] if k and (i // 3 * 3 + k) % 11 else STONE[3])
                for k in range(q, hh):
                    im.putpixel((X, y1 - hh + 1 + k), wl.getpixel((i, k)))
                im.putpixel((X, max(0, yt - depth)), INK); im.putpixel((X, yt), STONE[1]); im.putpixel((X, y1), INK)
            for X in (a, a + w - 1):
                q = top[min(w - 1, X - a) // 3 * 3]
                d.line((X, y1 - hh + 1 + q - depth, X, y1), fill=INK)
            leaves(im, [(a + 5 + rnd('w', x, i) * (w - 10), y1 - 26 + i * 8, 10) for i in range(3)], x + y * 9)
    # 散落的石塊：LPC 的石板（改成暖色）和石頭
    slab = sheet('Objects/Furniture/Stone Slab.png')
    def warm(s):
        a = np.array(s).astype(float); l = a[..., :3] @ (.3, .59, .11); o = np.array(STONE, 'uint8')[np.clip(l / 150 * 5.2, 0, 5).astype(int)]; o[l < 34] = INK; o[..., 3] = a[..., 3]; o[(a[..., 3] < 200)] = 0
        return Image.fromarray(o.astype('uint8'), 'RGBA')
    PIECES = [warm(slab.crop(b)) for b in ((0, 14, 32, 44), (32, 14, 64, 44), (70, 14, 120, 44))]
    PIECES = [p.crop(p.getbbox()) for p in PIECES]
    ROCKS = [L.cut(L.RO, 4, 6 - 0.0 + 0, 1, 1), L.cut(L.RO, 5, 6), L.cut(L.RO, 4, 7), L.cut(L.RO, 5, 7)]
    items = []
    for y in range(H):
        for x in range(X0, X0 + W):
            if ch(x, y) == 'm':
                a, b = pos(x, y)
                k = rnd('mk', x, y)
                if k > .86: continue
                p = PIECES[2] if k < .12 else PIECES[1] if k < .3 else PIECES[0] if k < .42 else ROCKS[int(k * 40) % 3]
                p = p.crop(p.getbbox())
                if k < .42:                                   # 斷掉的石板：一邊崩成不規則的斜口
                    ar = np.array(p); cut = int(p.width * (.62 + rnd('ct', x, y) * .3)); sl = 1 if rnd('cs', x, y) < .5 else -1
                    for yy2 in range(p.height):
                        e = cut + int(L.noise('ce', yy2, x * 9 + y, 4) * 6) - yy2 // 3
                        ar[yy2, e:] = 0
                        if 0 <= e - 1 < p.width and ar[yy2, e - 1, 3]: ar[yy2, e - 1] = INK
                        if 0 <= e - 4 < p.width and ar[yy2, e - 4, 3]: ar[yy2, max(0, e - 4):e - 1] = STONE[2]
                    p = Image.fromarray(ar, 'RGBA').copy()
                    if sl < 0: p = p.transpose(Image.FLIP_LEFT_RIGHT)
                items.append((b + 26 + rnd('my', x, y) * 6, a + 16 + (rnd('mx', x, y) - .5) * 14, p))
                for i in range(3):
                    q = ROCKS[3]; items.append((b + 10 + rnd('n1', x, y, i) * 20, a + rnd('n2', x, y, i) * 32, q.crop(q.getbbox())))
    for yy, xx, p in sorted(items, key=lambda q: q[0]):
        im.alpha_composite(Image.new('RGBA', (max(2, p.width - 2), 5), (20, 34, 30, 90)), (int(max(0, xx - p.width / 2 + 3)), int(min(im.height - 6, yy - 3))))
        paste(im, p, xx - p.width / 2, yy - p.height)
    for y in range(H):                                       # 石台腳下長出來的草
        for x in range(X0, X0 + W):
            if ch(x, y) in 'FRm' and rnd('gg', x, y) < .5:
                a, b = pos(x, y); g = L.cut(L.FL, 9, 3 + int(rnd('gh', x, y) * 2)); paste(im, g, a + rnd('gi', x, y) * 16 - 6, b + 8)
    return im


def columns():
    c = sheet('Structure/Pillars/Stone Pillar A.png').crop((0, 0, 32, 96)).copy()
    leaves(c, [(9, 88, 9), (12, 78, 8), (8, 68, 6)], 4)
    save(c, 'column')
    s = c.copy(); a = np.array(s)
    for x in range(32):
        q = 38 + int(L.noise('cb', x, 0, 5) * 12); a[:q, x] = 0
        if a[q, x, 3]:
            for k in range(3): a[min(95, q + k), x] = STONE[5] if k else INK
    s = Image.fromarray(a, 'RGBA').copy(); leaves(s, [(20, 52, 9), (23, 62, 8), (21, 72, 5)], 9); save(s, 'column-broken')


def altar():
    im = new(96, 96); d = ImageDraw.Draw(im)
    def tier(cy, rx, ry, th):
        d.ellipse((48 - rx - 1, cy - ry - 1, 48 + rx + 1, cy + ry + 1 + th), fill=INK); d.rectangle((48 - rx - 1, cy, 48 + rx + 1, cy + th), fill=INK)
        m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m); q.ellipse((48 - rx, cy - ry + th, 48 + rx, cy + ry + th), fill=255); q.rectangle((48 - rx, cy, 48 + rx, cy + th), fill=255)
        im.paste(shaded(96, 96, MARBLE, lambda x, y: .52 - np.abs(x / 96 - .32) * .75), (0, 0), m)
        for i in range(24):                                   # 側面的直溝
            an = i / 24 * math.pi; x = 48 + math.cos(an) * rx; y = cy + math.sin(an) * ry
            d.line((x, y + 2, x, y + th - 1), fill=MARBLE[0])
        m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((48 - rx, cy - ry, 48 + rx, cy + ry), fill=255)
        im.paste(shaded(96, 96, MARBLE, lambda x, y: .84 - (x / 96) * .22), (0, 0), m)
        d.arc((48 - rx, cy - ry, 48 + rx, cy + ry), 0, 180, fill=MARBLE[2])
    ground_shadow(im, 50, 66, 45, 24)
    tier(54, 45, 30, 8); tier(44, 36, 24, 7)
    for r, c in ((33, GOLD[1]), (32, GOLD[3]), (31, GOLD[4])):
        d.ellipse((48 - r, 44 - r * .66, 48 + r, 44 + r * .66), outline=c)
    d.ellipse((20, 26, 76, 62), fill=GEM[0]); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((21, 27, 75, 61), fill=255)
    im.paste(shaded(96, 96, GEM, lambda x, y: .42 - np.hypot((x - 48) / 27, (y - 44) / 17) * .26), (0, 0), m)
    sig(d, 48, 44, 25, .64)
    leaves(im, [(8, 66, 9), (14, 74, 8), (86, 68, 7)], 3)
    return im


def sig(d, cx, cy, r, k, c1=GEM[4], c2=GEM[3]):
    """法陣：兩個圓、六芒星、中心的光"""
    p = lambda an, rr: (cx + math.cos(an) * rr, cy + math.sin(an) * rr * k)
    for rr in (r - 1, r * .56):
        d.ellipse((cx - rr, cy - rr * k, cx + rr, cy + rr * k), outline=c2)
    for o in (0, math.pi):
        v = [p(-math.pi / 2 + o + i * 2 * math.pi / 3, r - 2) for i in range(3)]
        d.line(v + [v[0]], fill=c1)
    for i in range(6):
        x, y = p(i * math.pi / 3 + math.pi / 6, r - 2); d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=(255, 255, 255, 255))
    d.ellipse((cx - 5, cy - 4, cx + 5, cy + 4), fill=GEM[3]); d.ellipse((cx - 3, cy - 2, cx + 3, cy + 2), fill=(255, 255, 255, 255))


# ─────────────── 小物件 ───────────────
def board():
    im = new(64, 48)
    ground_shadow(im, 33, 44, 27, 3)
    for x in (8, 50):
        cyl(im, x, 6, x + 6, 45, WOOD)
    box(im, 3, 9, 60, 34, WOOD, .36, bev=1); box(im, 6, 12, 57, 31, WOOD, .5)
    d = ImageDraw.Draw(im)
    for y in (18, 24): d.line((7, y, 56, y), fill=WOOD[1])
    box(im, 0, 3, 63, 9, WOOD, .7, bev=1)
    for i, (x, y, w, h, c) in enumerate(((9, 13, 13, 16, '#f7edd2'), (25, 14, 14, 12, '#f2d58a'), (42, 13, 12, 17, '#f0b9c4'))):
        d.rectangle((x + 1, y + 1, x + w + 1, y + h + 1), fill=WOOD[0]); d.rectangle((x, y, x + w, y + h), fill=c, outline=INK)
        for k in range(y + 5, y + h - 1, 3): d.line((x + 2, k, x + w - 3 - (k % 2) * 2, k), fill='#8a6a5c')
        d.rectangle((x + w // 2, y + 1, x + w // 2 + 1, y + 2), fill=RED[3])
    leaves(im, [(8, 44, 6), (55, 44, 7)], 2)
    return im


def fish_sign():
    im = new(32, 48)
    ground_shadow(im, 17, 45, 10, 2)
    cyl(im, 13, 20, 18, 46, WOOD)
    box(im, 0, 1, 31, 26, WOOD, .42, bev=1); box(im, 1, 2, 30, 25, WOOD, .64)
    f = sheet('Objects/Small Items/Food/Seafood A.png').crop((0, 0, 32, 32)); f = f.crop(f.getbbox())
    a = np.array(Image.open(os.path.join(ROOT, 'assets', 'items', 'fish_small.png')).convert('RGBA')) if os.path.exists(os.path.join(ROOT, 'assets', 'items', 'fish_small.png')) else np.array(f)
    sc = Image.fromarray(a, 'RGBA'); sc = sc.crop(sc.getbbox()); ImageDraw.Draw(im).rectangle((3, 4, 28, 23), fill='#cfe8ea', outline=WOOD[0]); paste(im, sc, 16 - sc.width / 2, 13.5 - sc.height / 2)
    for x in (3, 27):
        for y in (2, 24): ImageDraw.Draw(im).rectangle((x, y, x + 1, y + 1), fill=GOLD[4])
    leaves(im, [(13, 45, 6), (19, 46, 5)], 5)
    return im


def lamps():
    s = sheet('Objects/Furniture/Lighting, Outdoors.png')
    for i, n in ((0, 'lamp-lit'), (1, 'lamp')):
        c = s.crop((i * 32, 0, i * 32 + 32, 96)); bb = c.getbbox(); c = c.crop(bb); im = new(32, 96); paste(im, c, (32 - c.width) // 2, 95 - c.height); ground_shadow(im, 17, 92, 9, 2); save(im, n)


def offering():
    p = sheet('Structure/Pillars/Stone Pillar A.png'); im = new(32, 48)
    ground_shadow(im, 17, 45, 13, 3)
    im.alpha_composite(p.crop((0, 66, 32, 96)), (0, 17)); im.alpha_composite(p.crop((0, 0, 32, 16)), (0, 9))
    d = ImageDraw.Draw(im)
    d.polygon([(16, 0), (21, 6), (16, 14), (11, 6)], fill=GEM[2], outline=INK); d.polygon([(16, 1), (16, 13), (12, 6)], fill=GEM[4]); d.line((16, 2, 19, 6), fill=GEM[5])
    leaves(im, [(8, 45, 6), (24, 44, 6)], 6)
    return im


def soil_patch(w, h):
    s = sheet('Terrain/tilled_soil.png').crop((16, 12, 80, 76))
    im = new(w, h); L.paste(im, s.resize((w, h), Image.NEAREST) if (w, h) != s.size else s, 0, 0)
    return im


def sprout(im, x, y, s):
    d = ImageDraw.Draw(im)
    d.line((x, y, x, y - 3 * s), fill=GREEN[1])
    for k in range(s):
        yy = y - 2 - k * 3
        for sg in (-1, 1):
            d.line((x, yy, x + sg * (2 + s), yy - 2), fill=GREEN[3]); d.point((x + sg * (3 + s), yy - 3), fill=GREEN[4]); d.line((x, yy + 1, x + sg * (1 + s), yy - 1), fill=GREEN[1])


def plot(stage):
    im = new(64, 64)
    box(im, 0, 1, 63, 63, WOOD, .36, bev=1)
    so = sheet('Terrain/tilled_soil.png').crop((18, 14, 74, 70)); im.paste(Image.new('RGBA', (56, 54), SOIL[2]), (4, 5)); im.alpha_composite(so.crop((0, 0, 56, 54)), (4, 5))
    im.alpha_composite(Image.new('RGBA', (56, 4), (30, 14, 20, 110)), (4, 5))
    if stage == 'growing':
        for j in range(3):
            for i in range(4): sprout(im, 11 + i * 14, 20 + j * 17, 2)
    if stage == 'ripe':
        for j in range(3):
            for i in range(3):
                x, y = 12 + i * 19, 20 + j * 17
                ball(im, x, y - 1, 5, ramp('9a5a86 c98ab0 e8bcd0 f8e4ea ffffff ffffff')); sprout(im, x, y - 5, 3); sprout(im, x - 2, y - 5, 2); sprout(im, x + 2, y - 5, 2)
    box(im, 0, 57, 63, 63, WOOD, .5, bev=1); box(im, 0, 0, 63, 5, WOOD, .72, bev=1); box(im, 0, 0, 5, 63, WOOD, .66, bev=1); box(im, 58, 0, 63, 63, WOOD, .5, bev=1)
    for x in (0, 57):
        for y in (0, 56): box(im, x, y, x + 6, y + 7, WOOD, .78, bev=1)
    return im


def bridge():
    """6×3.5 格：橋面在中間兩格，前後有欄杆，兩頭是石墩"""
    im = new(192, 112); d = ImageDraw.Draw(im)
    arch = lambda x: round(4 * math.sin(max(0, min(1, (x - 12) / 168)) * math.pi))
    im.alpha_composite(Image.new('RGBA', (140, 12), (16, 40, 64, 110)), (26, 98))
    for x0 in (0, 170):                                       # 石墩
        box(im, x0, 30, x0 + 21, 104, STONE, .7, bev=1)
        for y in range(88, 104, 8): d.line((x0 + 1, y, x0 + 20, y), fill=STONE[1])
        im.paste(sheet('Structure/Walls/Jagged Stone Walls.png').crop((0, 30, 20, 46)), (x0 + 1, 88))
    for i in range(22):                                       # 橋板
        x = 8 + i * 8; a = arch(x + 4)
        v = .56 + (rnd('pl', i) - .5) * .16
        im.paste(shaded(8, 62, WOOD, lambda xx, yy: v + .06 - yy / 62 * .1 + .05 * np.sin(yy * .7 + i)), (x, 34 - a))
        d.line((x, 34 - a, x, 95 - a), fill=WOOD[0]); d.line((x + 1, 34 - a, x + 1, 95 - a), fill=WOOD[4]); d.line((x, 95 - a, x + 7, 95 - a), fill=WOOD[1])
        d.rectangle((x, 96 - a, x + 7, 102 - a), fill=WOOD[1]); d.line((x, 102 - a, x + 7, 102 - a), fill=INK); d.point((x + 4, 38 - a), fill=WOOD[1]); d.point((x + 4, 91 - a), fill=WOOD[1])
    def rail(yb, front):
        for k in range(7):
            x = 8 + k * 28; a = arch(x + 3)
            cyl(im, x, yb - 24 - a, x + 6, yb - a, WOOD); box(im, x - 1, yb - 27 - a, x + 7, yb - 23 - a, WOOD, .74)
        for off, th in ((19, 4), (10, 3)):
            for x in range(6, 186):
                a = arch(x); y = yb - off - a
                d.line((x, y - 1, x, y + th), fill=INK); d.line((x, y, x, y + th - 1), fill=WOOD[3]); d.point((x, y), fill=WOOD[5]); d.point((x, y + th - 1), fill=WOOD[1])
        for k in range(7):
            x = 8 + k * 28; a = arch(x + 3); cyl(im, x, yb - 24 - a, x + 6, yb - a - (0 if front else 2), WOOD); box(im, x - 1, yb - 27 - a, x + 7, yb - 23 - a, WOOD, .74)
    rail(36, False); rail(106, True)
    return im


def tank():
    """大魚缸（3.5×2.75 格）：木櫃上放玻璃缸，六格動畫，魚在裡面游"""
    W, H, N = 112, 88, 6
    out = new(W * N, H)
    F = {k: Image.open(os.path.join(ROOT, 'assets', 'fish', f'fish_{k}.png')).convert('RGBA') for k in ('koi', 'small', 'odd')}
    F = {k: v.resize((v.width * 2 // 3, v.height * 2 // 3), Image.NEAREST) for k, v in F.items()}
    water = ramp('205a73 256a82 2a7a90 37979f 4fb4bb 8fdadb')
    for n in range(N):
        im = new(W, H); d = ImageDraw.Draw(im)
        ground_shadow(im, 57, 84, 54, 3)
        box(im, 3, 60, 108, 85, WOOD, .44, bev=1); box(im, 0, 56, 111, 63, WOOD, .7, bev=1)
        for x in (8, 42, 76): box(im, x, 66, x + 28, 82, WOOD, .54, bev=1); d.rectangle((x + 12, 73, x + 15, 74), fill=GOLD[4])
        d.rectangle((5, 6, 106, 57), fill=INK)
        im.paste(shaded(98, 47, water, lambda x, y: .82 - y / 47 * .7 + .05 * np.sin(x * .12 + n * 1.05 + y * .2)), (7, 9))
        for k in range(4):                                    # 光線
            for y in range(9, 48, 2): im.alpha_composite(Image.new('RGBA', (7, 2), (220, 250, 245, 34)), (18 + k * 24 - y // 3, y))
        for x in range(7, 105): d.line((x, 50 + round(math.sin(x * .13)), x, 55), fill='#d9b777'); d.point((x, 50 + round(math.sin(x * .13))), fill='#f4dda6')
        rk = L.cut(L.RO, 4, 7); rk = rk.crop(rk.getbbox()); paste(im, rk.resize((20, 16), Image.NEAREST), 70, 37)
        for x, h in ((13, 20), (18, 13), (50, 16), (55, 23), (94, 24), (99, 15)):
            for y in range(h):
                xx = x + round(math.sin(n * 1.05 + y * .35) * y / h * 2); d.line((xx, 51 - y, xx + 1, 51 - y), fill=GREEN[4 if y % 3 else 2])
        for k, x0, y, sp, fl in (('koi', 24, 16, 1, 1), ('small', 62, 26, 1, -1), ('odd', 34, 32, 1, -1), ('small', 74, 13, 1, 1)):
            f = F[k] if fl > 0 else F[k].transpose(Image.FLIP_LEFT_RIGHT)
            paste(im, f, x0 + fl * round(math.sin(n / N * 2 * math.pi) * 5), y + round(math.sin(n / N * 2 * math.pi + x0) * 1.5))
        for k in range(4):
            y = 46 - ((n * 7 + k * 11) % 40); d.rectangle((58 + (k % 2) * 3, y, 59 + (k % 2) * 3, y + 1), fill='#d8f6f4')
        d.line((7, 9, 104, 9), fill='#d8f6f4')
        d.line((9, 12, 9, 40), fill=(255, 255, 255, 150)); d.line((11, 12, 11, 26), fill=(255, 255, 255, 110))
        for x in (3, 104): cyl(im, x, 5, x + 4, 58, GOLD)
        box(im, 1, 0, 110, 8, WOOD, .66, bev=1); box(im, 40, 2, 71, 6, GOLD, .7)
        out.paste(im, (n * W, 0))
    return out


def dig(used):
    im = new(32, 32); d = ImageDraw.Draw(im)
    s = sheet('Terrain/tilled_soil.png').crop((8, 6, 88, 86)).resize((28, 18), Image.NEAREST); paste(im, s, 2, 13)
    if used:
        d.ellipse((9, 17, 23, 26), fill=SOIL[0]); d.ellipse((10, 18, 22, 25), fill=SOIL[1])
        return im
    ball(im, 16, 20, 7, SOIL); d.rectangle((3, 24, 28, 31), fill=(0, 0, 0, 0)); paste(im, s.crop((0, 10, 28, 18)), 2, 23)
    for x, y, r in ((9, 8, 2), (22, 5, 3), (27, 13, 1)):      # 閃光
        d.line((x - r, y, x + r, y), fill=GOLD[4]); d.line((x, y - r, x, y + r), fill=GOLD[4]); d.point((x, y), fill='#ffffff')
    return im


def pond_rock(found):
    im = new(48, 32); r = L.cut(L.RO, 2, 7, 2, 1); r = r.crop(r.getbbox()); r = r.crop((0, 0, 48, r.height)) if r.width > 48 else r
    r = L.cut(L.RO, 4, 6); r = r.crop(r.getbbox()); r2 = L.cut(L.RO, 4, 7); r2 = r2.crop(r2.getbbox())
    paste(im, r2, 0, 31 - r2.height); paste(im, r, 25, 31 - r.height)
    leaves(im, [(4, 29, 6), (30, 29, 6)], 3)
    if found:
        f = Image.open(os.path.join(ROOT, 'assets', 'fish', 'fish_koi.png')).convert('RGBA'); paste(im, f.resize((24, 12), Image.NEAREST), 20, 6)
        d = ImageDraw.Draw(im)
        for x, y in ((44, 5), (40, 1), (46, 11)): d.rectangle((x, y, x + 1, y + 1), fill='#d8f6f4')
    return im


def bug():
    im = new(128, 32)
    for n in range(4):
        g = R.glow(26, (240, 255, 140), 120 - (n % 2) * 40); y = (0, -2, -3, -1)[n]
        im.alpha_composite(g, (n * 32 + 3, 4 + max(-4, y)))
        d = ImageDraw.Draw(im); x, yy = n * 32 + 16, 16 + y
        up = n % 2
        for sg in (-1, 1): d.polygon([(x, yy - 1), (x + sg * 6, yy - (6 if up else 2)), (x + sg * 5, yy + (0 if up else 3))], fill=(214, 236, 244, 230), outline=INK)
        d.ellipse((x - 2, yy - 4, x + 2, yy + 5), fill=INK); d.rectangle((x - 1, yy + 1, x + 1, yy + 4), fill='#ffff9a'); d.point((x, yy - 2), fill=WOOD[4])
    return im


# ─────────────── 物品圖示（24×24）、獎盃（22×26） ───────────────
def sack(r, mark):
    im = new(24, 24); d = ImageDraw.Draw(im)
    m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m); q.ellipse((3, 7, 20, 22), fill=255); q.rectangle((7, 5, 16, 12), fill=255); q.polygon([(6, 1), (17, 1), (15, 6), (8, 6)], fill=255)
    im.paste(shaded(24, 24, r, lambda x, y: .86 - np.hypot(x - 8, y - 9) / 24 * 1.0), (0, 0), m)
    d.line((7, 6, 16, 6), fill=GOLD[1]); d.line((7, 7, 16, 7), fill=GOLD[3])
    mark(im, d)
    return outline(im)


def m_turnip(im, d): d.ellipse((9, 13, 14, 18), fill='#fff6f0', outline='#a2587e'); d.line((11, 10, 11, 12), fill=GREEN[1]); d.line((13, 10, 12, 12), fill=GREEN[1])
def m_star(im, d): star(d, 11.5, 14.5, 5, GOLD[4], GOLD[0])
def m_fish(im, d): d.ellipse((7, 12, 14, 17), fill=NAVY[4]); d.polygon([(14, 14), (17, 12), (17, 17)], fill=NAVY[4]); d.point((9, 14), fill='#ffffff')
def m_leaf(im, d): d.polygon([(8, 18), (9, 12), (15, 11), (14, 17)], fill=GREEN[5]); d.line((8, 18, 14, 12), fill=GREEN[1])


def star(d, cx, cy, r, c, o=None):
    p = [(cx + math.cos(-math.pi / 2 + i * math.pi / 5) * (r if i % 2 == 0 else r * .46), cy + math.sin(-math.pi / 2 + i * math.pi / 5) * (r if i % 2 == 0 else r * .46)) for i in range(10)]
    d.polygon(p, fill=c, outline=o)


def blob(draw, r, f):
    m = Image.new('L', (24, 24), 0); draw(ImageDraw.Draw(m)); im = new(24, 24); im.paste(shaded(24, 24, r, f), (0, 0), m); return im


def fish_icon(r, belly, spots=None):
    im = blob(lambda q: (q.ellipse((2, 7, 18, 18), fill=255), q.polygon([(16, 12), (22, 6), (21, 12), (22, 19)], fill=255), q.polygon([(7, 8), (12, 3), (14, 8)], fill=255)), r, lambda x, y: .85 - (y - 6) / 13 * .5)
    im = im.transpose(Image.FLIP_LEFT_RIGHT); d = ImageDraw.Draw(im)
    for x in range(7, 20): d.line((x, 15, x, 16), fill=belly) if im.getpixel((x, 16))[3] else None
    if spots:
        for x, y, w, h in ((9, 8, 4, 4), (15, 9, 3, 3), (6, 12, 2, 2)): d.rectangle((x, y, x + w, y + h), fill=spots)
    d.rectangle((17, 11, 18, 12), fill=INK); d.point((17, 11), fill='#ffffff'); d.line((13, 10, 13, 14), fill=r[1])
    return outline(im)


def leaf_icon(c):
    r = [M.RGBS[c][min(4, i)] for i in range(5)] + [M.RGBS[c][4]]
    im = blob(lambda q: q.polygon([(4, 20), (3, 12), (7, 5), (15, 2), (21, 2), (21, 9), (17, 16), (10, 20)], fill=255), r, lambda x, y: .5 + (x - y) / 40)
    d = ImageDraw.Draw(im); d.line((3, 21, 19, 4), fill=r[0])
    for k in range(3): d.line((8 + k * 4, 16 - k * 4, 7 + k * 4, 10 - k * 3), fill=r[1]); d.line((8 + k * 4, 16 - k * 4, 14 + k * 3, 16 - k * 4), fill=r[1])
    return outline(im)


def items():
    I = {}
    tan = ramp('5e3f26 86603a ac8453 cfa974 e8cc98 fbeac4')
    I['seed_turnip'] = sack(tan, m_turnip); I['seed_star'] = sack(ramp('3c2f63 57468a 7762b0 9a86d0 bfb0ea e4dcff'), m_star)
    I['feed'] = sack(ramp('5a2f22 83492f ac6a41 cf8f58 e8b67c fbdcae'), m_fish); I['fertilizer'] = sack(ramp('1f4430 2f6340 478552 69a868 93c884 c8e8b0'), m_leaf)
    im = blob(lambda q: (q.ellipse((3, 8, 20, 22), fill=255), q.rectangle((9, 3, 14, 11), fill=255)), ramp('6a86a0 8fb0c4 b4d2de d4eaf0 ecf8fa ffffff'), lambda x, y: .8 - x / 24 * .5)
    liq = blob(lambda q: (q.ellipse((5, 10, 18, 20), fill=255), q.rectangle((0, 0, 24, 12), fill=0)), ramp('7a2050 a83270 d8508c f078a8 ffa8c8 ffe0ec'), lambda x, y: .8 - np.hypot(x - 9, y - 13) / 14)
    im.alpha_composite(liq); d = ImageDraw.Draw(im); d.rectangle((8, 1, 15, 4), fill=WOOD[3]); d.line((8, 1, 15, 1), fill=WOOD[5]); d.rectangle((6, 12, 7, 15), fill='#ffffff'); I['growth_tonic'] = outline(im)
    im = new(24, 24); cyl(im, 4, 11, 19, 22, R.STEEL); d = ImageDraw.Draw(im); d.ellipse((4, 8, 19, 14), fill=SOIL[1], outline=INK); d.rectangle((5, 15, 18, 18), fill=RED[3])
    for k, (x, y) in enumerate(((8, 11), (8, 8), (9, 6), (11, 5), (13, 6), (14, 8), (15, 10))): d.ellipse((x - 1, y - 1, x + 2, y + 2), fill='#ec8ea0' if k % 2 else '#d86a84')
    I['bait'] = outline(im)
    im = new(24, 24); ball(im, 12, 15, 7, ramp('8a4a78 b878a0 dca8c0 f4dce4 fff4f4 ffffff')); d = ImageDraw.Draw(im); d.line((12, 22, 12, 23), fill='#b878a0')
    for x, y in ((6, 1), (12, 0), (18, 2)): d.polygon([(12, 9), (x - 2, y + 2), (x + 2, y)], fill=GREEN[3]); d.line((12, 9, x, y + 1), fill=GREEN[5])
    I['crop_turnip'] = outline(im)
    im = blob(lambda q: star(q, 12, 13, 11, 255), GOLD, lambda x, y: .92 - np.hypot(x - 9, y - 9) / 22); d = ImageDraw.Draw(im); d.polygon([(12, 4), (17, 0), (19, 3)], fill=GREEN[4]); d.rectangle((9, 11, 10, 13), fill=INK); d.rectangle((14, 11, 15, 13), fill=INK); d.line((11, 15, 13, 15), fill=GOLD[0]); I['crop_star'] = outline(im)
    I['fish_small'] = fish_icon(ramp('28405c 3a5f80 5582a4 7ea8c4 aed0e0 dff0f6'), '#e8f4f8'); I['fish_koi'] = fish_icon(ramp('b8a090 d8c4b4 ece0d4 f8f2ea ffffff ffffff'), '#ffffff', '#e8703a'); I['fish_odd'] = fish_icon(ramp('1d5a48 2c8060 46a878 5a4fa0 7a6cc8 b0a4f0'), '#c8b4f4', '#f0c850')
    for n, c1, c2 in (('bug_firefly', ramp('2a2028 443440 62505a 86727a ac989c d4c4c4'), '#fdf58a'), ('bug_glow', ramp('182050 243478 3450a4 4a78cc 78a8ea b8d8ff'), '#7af4e0')):
        im = blob(lambda q: q.ellipse((6, 6, 17, 20), fill=255), c1, lambda x, y: .8 - np.hypot(x - 9, y - 9) / 16); d = ImageDraw.Draw(im)
        d.ellipse((8, 2, 15, 8), fill=c1[1]); d.line((11, 7, 11, 19), fill=c1[0]); d.rectangle((8, 17, 15, 20), fill=c2); d.line((9, 2, 7, 0), fill=INK); d.line((14, 2, 16, 0), fill=INK)
        for y in (9, 13, 17): d.line((5, y, 2, y - 1), fill=INK); d.line((18, y, 21, y - 1), fill=INK)
        I[n] = outline(im)
    for n, c in (('leaf_pink', 'pink'), ('leaf_purple', 'purple'), ('leaf_teal', 'teal'), ('leaf_gold', 'gold')): I[n] = leaf_icon(c)
    im = new(24, 24); ball(im, 12, 12, 9.5, GOLD); d = ImageDraw.Draw(im); d.ellipse((5, 5, 18, 18), outline=GOLD[1]); d.rectangle((9, 9, 14, 14), fill=INK); d.rectangle((10, 10, 13, 13), fill=(0, 0, 0, 0)); I['coin_old'] = im
    im = blob(lambda q: (q.pieslice((1, 2, 22, 30), 200, 340, fill=255), q.polygon([(2, 12), (21, 12), (14, 21), (9, 21)], fill=255)), ramp('b06a5c d08c78 ecb49c f8d4c0 fff0e4 ffffff'), lambda x, y: .85 - np.abs(x - 10) / 24 - y / 60); d = ImageDraw.Draw(im)
    for x in (4, 8, 12, 16, 20): d.line((12, 21, x, 5), fill='#d08c78')
    I['shell'] = outline(im)
    for n, im in I.items(): save(im, n, os.path.join(ROOT, 'assets', 'items'))


def trophies():
    D = os.path.join(ROOT, 'assets', 'rooms')
    def base(im): box(im, 5, 20, 16, 24, WOOD, .5)
    im = new(22, 26); d = ImageDraw.Draw(im); d.arc((0, 3, 9, 12), 60, 300, fill=GOLD[2], width=2); d.arc((12, 3, 21, 12), 240, 120, fill=GOLD[2], width=2)
    m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m); q.pieslice((4, -8, 17, 16), 0, 180, fill=255); q.rectangle((9, 14, 12, 20), fill=255); im.paste(shaded(22, 26, GOLD, lambda x, y: .92 - x / 22 * .7), (0, 0), m); base(im); star(d, 10.5, 8, 3, GOLD[5]); save(outline(im), 'trophy-cup', D)
    im = new(22, 26); d = ImageDraw.Draw(im); d.polygon([(4, 0), (9, 0), (13, 11), (9, 13)], fill=RED[3]); d.polygon([(17, 0), (12, 0), (8, 11), (12, 13)], fill=NAVY[4]); ball(im, 11, 17, 7, GOLD); star(d, 10.5, 16.5, 4, GOLD[5], GOLD[1]); save(outline(im), 'trophy-medal', D)
    im = new(22, 26); m = Image.new('L', im.size, 0); star(ImageDraw.Draw(m), 10.5, 11, 10.5, 255); im.paste(shaded(22, 26, GOLD, lambda x, y: .95 - np.hypot(x - 8, y - 7) / 18), (0, 0), m); base(im); save(outline(im), 'trophy-star', D)
    im = new(22, 26); box(im, 4, 5, 17, 21, ramp('a88458 c8a878 e2c898 f3e2bd fff3d6 ffffff'), .6); d = ImageDraw.Draw(im); cyl(im, 1, 2, 20, 6, WOOD); cyl(im, 1, 20, 20, 24, WOOD)
    for y in (9, 12, 15): d.line((7, y, 14 - y % 2 * 2, y), fill=WOOD[1])
    d.ellipse((12, 15, 16, 19), fill=RED[3]); save(outline(im), 'trophy-scroll', D)


def scene_ring():
    """召喚卡環的背景：天空、白色神殿的柱廊、紫色花毯與光"""
    import glob
    im = new(640, 400)
    sky = Image.open(glob.glob(os.path.join(R.SP, 'western-fps-2d', '**', 'sky-background.png'), recursive=True)[0]).convert('RGBA')
    im.paste(sky, (0, 0)); im.paste(sky.transpose(Image.FLIP_LEFT_RIGHT), (320, 0)); im.alpha_composite(Image.new('RGBA', (640, 240), (226, 214, 255, 150)), (0, 0))
    fl = sheet('Structure/Floor/Tile B.png').crop((0, 0, 32, 32))
    for y in range(250, 400, 32):
        for x in range(0, 640, 32): im.paste(fl, (x, y))
    im.alpha_composite(Image.new('RGBA', (640, 150), (208, 190, 250, 70)), (0, 250))
    im.paste(R.carpet(256, 160, 672, 384), (192, 256))
    for k in range(3): box(im, 150 - k * 14, 226 + k * 9, 489 + k * 14, 236 + k * 9, MARBLE, .8 - k * .06, bev=1)
    c = Image.new('L', im.size, 0); ImageDraw.Draw(c).ellipse((214, 42, 426, 254), fill=255); ImageDraw.Draw(c).rectangle((0, 226, 640, 400), fill=0)
    im.paste(shaded(640, 400, ramp('4a2f96 6a4cc4 8f70e0 b49af2 d8c8fc f6f0ff'), lambda x, y: 1.0 - np.hypot(x - 320, y - 148) / 106 * .75), (0, 0), c)
    d = ImageDraw.Draw(im)
    for r, col in ((107, INK), (106, GOLD[3]), (105, GOLD[4]), (104, GOLD[1])): d.arc((320 - r, 148 - r, 320 + r, 148 + r), 133, 47, fill=col)
    p = sheet('Structure/Pillars/Stone Pillar A.png').crop((0, 0, 32, 96))
    def pillar(x, y0, y1):
        im.paste(p.crop((0, 0, 32, 32)), (x, y0), p.crop((0, 0, 32, 32)))
        for y in range(y0 + 32, y1 - 32, 16): im.alpha_composite(p.crop((0, 40, 32, 40 + min(16, y1 - 32 - y))), (x, y))
        im.alpha_composite(p.crop((0, 64, 32, 96)), (x, y1 - 32))
    for x in (96, 512): pillar(x, 60, 244)
    box(im, 60, 44, 168, 62, MARBLE, .74, bev=2); box(im, 472, 44, 580, 62, MARBLE, .74, bev=2)
    for x in (24, 584): pillar(x, 24, 300)
    box(im, 0, 4, 78, 26, MARBLE, .8, bev=2); box(im, 562, 4, 639, 26, MARBLE, .8, bev=2)
    leaves(im, [(30 + rnd('p', i) * 26, 40 + i * 14, 14) for i in range(9)] + [(590 + rnd('q', i) * 24, 34 + i * 12, 12) for i in range(7)] + [(100 + rnd('r', i) * 20, 210 + i * 8, 9) for i in range(4)], 8)
    for i in range(60):
        x, y = rnd('sx', i) * 640, rnd('sy', i) * 260; cc = GEM[4] if i % 3 else GOLD[4]; d.rectangle((x, y, x + 1, y + 1), fill=cc)
    return im


def sigil():
    im = new(192, 192); d = ImageDraw.Draw(im); sig(d, 96, 96, 94, 1); sig(d, 96, 96, 60, 1, GOLD[4], GOLD[3])
    return im


def chip(r):
    im = new(30, 30); ball(im, 15, 15, 14, r); d = ImageDraw.Draw(im)
    for i in range(8):
        a = i * math.pi / 4; x, y = 14.5 + math.cos(a) * 11.5, 14.5 + math.sin(a) * 11.5; d.rectangle((x - 2, y - 2, x + 2, y + 2), fill='#fff6e4')
    d.ellipse((5, 5, 24, 24), fill=r[2], outline=INK); d.ellipse((6, 6, 23, 23), outline=r[4])
    return im


def main():
    items()
    save(temple(), 'temple'); columns(); save(altar(), 'altar'); save(board(), 'board'); save(fish_sign(), 'fish-sign'); lamps(); save(offering(), 'offering')
    for s in ('empty', 'growing', 'ripe'): save(plot(s), 'plot-' + s)
    save(bridge(), 'bridge'); save(tank(), 'tank'); save(dig(False), 'dig'); save(dig(True), 'dig-used'); save(pond_rock(False), 'pond'); save(pond_rock(True), 'pond-found'); save(bug(), 'bug')
    trophies(); save(scene_ring(), 'scene-ring'); save(sigil(), 'sigil')
    for i, r in enumerate((RED, ramp('1c3a5c 285a86 3a7cae 5aa0d0 8cc4ea c4e6fa'), NAVY)): save(chip(r), f'chip-{i}')


if __name__ == '__main__':
    main()

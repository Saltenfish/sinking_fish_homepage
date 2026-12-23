#!/usr/bin/env python3
"""用 LPC Revised（畫師畫的開源像素素材）組出小鎮的地面、水岸、樹林、花草、房子和人物。

用法：  git clone --filter=blob:none https://github.com/ElizaWy/LPC  /某處/LPC
        LPC_DIR=/某處/LPC python3 tools/make_lpc_map.py          （需要 Pillow 和 node）

授權：LPC Revised 是 OGA-BY 3.0／CC-BY 3.0，可以使用與修改，但一定要標示作者。
      用到的檔案和作者列在 assets/lpc/CREDITS.md，網站的「選單 → 素材來源」也有列；用了新的檔案要補上去。

輸入：js/data/maps/town.js（格子、PATHS、pad）。改了地圖就重跑這支，畫面和碰撞才會一致。
輸出：assets/lpc/ground.png   整張地面（含地圖外 pad 格的樹林）
      assets/lpc/canopy.png   南邊樹林的樹冠，蓋在人物上面
      assets/lpc/*.png        房子、樹、岩石、花叢、柵欄、高草叢、許願樹、人物、水流動畫

自動拼接的原理（跟大部分像素遊戲一樣）：每個格子看四個角是哪一種地面，挑對應的那一塊圖。
"""
import json
import math
import os
import random
import subprocess
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LPC = os.environ.get('LPC_DIR', '/home/claude/ref/lpc')
OUT = os.path.join(ROOT, 'assets', 'lpc')
T = 32
os.makedirs(OUT, exist_ok=True)

town = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e',
     "const m=await import('./js/data/maps/town.js');console.log(JSON.stringify({rows:m.town.rows,pad:m.town.pad,paths:m.PATHS,objects:m.town.objects}))"], cwd=ROOT))
ROWS, PAD, PATHS = town['rows'], town['pad'], town['paths']
W, H = len(ROWS[0]), len(ROWS)
FW, FH = W + PAD * 2, H + PAD * 2

_cache = {}


def sheet(path):
    if path not in _cache:
        _cache[path] = Image.open(os.path.join(LPC, path)).convert('RGBA')
    return _cache[path]


TER = 'Terrain/terrain_summer.png'
TREES = 'Terrain/trees_summer.png'
PLANTS = 'Terrain/plants_summer.png'


def cut(path, x, y, w=1, h=1):
    """從素材表剪下一塊（單位：格）"""
    return sheet(path).crop((round(x * T), round(y * T), round((x + w) * T), round((y + h) * T)))


def green_grass():
    """高草原本偏枯黃，調成夏天的綠（只改 plants 表右上角那幾叢）"""
    px = sheet(PLANTS).load()
    for y in range(0, 128):
        for x in range(256, 448 if y < 64 else 352):
            c = px[x, y]
            if c[3] and c[0] > c[1] * .82 and c[0] > 60:
                px[x, y] = (int(c[0] * .62), int(c[1] * .93), int(c[2] * .9), c[3])


green_grass()


def new(w, h):
    return Image.new('RGBA', (w, h), (0, 0, 0, 0))


def rnd(*k):
    """固定的亂數（同樣的位置每次都一樣）"""
    h = 2166136261
    for v in k:
        for ch in str(v):
            h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
        h = ((h ^ 0x9E) * 16777619) & 0xFFFFFFFF
    h ^= h >> 15
    h = (h * 2246822519) & 0xFFFFFFFF
    return ((h ^ (h >> 13)) & 0xFFFFFFFF) / 2 ** 32


def noise(key, x, y, s):
    """平滑雜訊 0～1，用來讓花草一叢一叢的"""
    x, y = x / s, y / s
    x0, y0 = math.floor(x), math.floor(y)
    fx, fy = x - x0, y - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = rnd(key, x0, y0) * (1 - fx) + rnd(key, x0 + 1, y0) * fx
    b = rnd(key, x0, y0 + 1) * (1 - fx) + rnd(key, x0 + 1, y0 + 1) * fx
    return a * (1 - fy) + b * fy


def ch(x, y):
    """地圖外的格子：溪流往上下延伸，其他都是樹林"""
    if 0 <= x < W and 0 <= y < H:
        return ROWS[y][x]
    if 31 <= x <= 34:
        return '~'
    return '#'


WATER = set('~o=')


def paste(im, src, x, y):
    im.alpha_composite(src, (max(0, round(x)), max(0, round(y))), (max(0, -round(x)), max(0, -round(y)))) if round(x) > -src.width and round(y) > -src.height and round(x) < im.width and round(y) < im.height else None


# ─────────────── 四角拼接 ───────────────
def corner_tiles(ring_x, ring_y, hole_x, hole_y, path=TER):
    """ring：3×3 的一圈（外圍）；hole：2×2（內角）。回傳 {(左上,右上,左下,右下): 圖}"""
    r = lambda i, j: cut(path, ring_x + i, ring_y + j)
    q = lambda i, j: cut(path, hole_x + i, hole_y + j)
    return {
        (0, 0, 0, 1): r(0, 0), (0, 0, 1, 1): r(1, 0), (0, 0, 1, 0): r(2, 0),
        (0, 1, 0, 1): r(0, 1), (1, 0, 1, 0): r(2, 1),
        (0, 1, 0, 0): r(0, 2), (1, 1, 0, 0): r(1, 2), (1, 0, 0, 0): r(2, 2),
        (1, 1, 1, 0): q(0, 0), (1, 1, 0, 1): q(1, 0), (1, 0, 1, 1): q(0, 1), (0, 1, 1, 1): q(1, 1),
    }


GRASS_ON = corner_tiles(0, 3, 0, 6)           # 草地蓋在別的地面上（去背）
BANK = corner_tiles(0, 10, 0, 13)             # 水：四周是草地，北岸看得到土壁
GRASS_FILL = [cut(TER, 1, 1)] + [cut(TER, 3 + i, 1 + j) for j in range(2) for i in range(3)]
DIRT_FILL = [cut(TER, 3 + i, 3 + j) for j in range(2) for i in range(3)]
WATER_FILL = [cut(TER, 12 + i, 16 + j) for j in range(2) for i in range(4)]
WATER_TEX = [cut(TER, 0, 13), cut(TER, 1, 13), cut(TER, 0, 14), cut(TER, 1, 14)]


def dist_seg(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / max(1e-6, dx * dx + dy * dy)))
    return math.hypot(px - ax - dx * t, py - ay - dy * t), t


def path_dist(x, y, kind):
    best = 99
    for k, pts in PATHS:
        if k != kind:
            continue
        for a, b in zip(pts, pts[1:]):
            best = min(best, dist_seg(x, y, a, b)[0])
    return best


FARM = (1, 18, 15, 26)      # 農田一帶：整片翻過的土


def is_dirt(vx, vy):
    """格子的角（vx, vy）是不是泥土"""
    if FARM[0] <= vx <= FARM[2] and FARM[1] <= vy <= FARM[3]:
        inner = 2 <= vx <= 14 and 19 <= vy <= 25
        return inner or noise('farm', vx, vy, 1.7) > 0.35
    d = path_dist(vx, vy, 'dirt')
    n = noise('w', vx, vy, 2.2)
    if d < 0.62 + n * 0.75:
        return noise('gap', vx, vy, 3.1) > 0.27      # 斷斷續續：有些地方被草蓋掉
    d = path_dist(vx, vy, 'stone')
    if d < 0.72 + n * 0.25:
        return True
    for hx, hy in ((6, 9), (38.5, 7), (45, 7)):        # 門口踩出來的泥地
        if math.hypot((vx - hx) / 1.7, vy - hy) < 1.05:
            return True
    return False


def is_water(vx, vy):
    return all(ch(vx + i, vy + j) in WATER for i in (-1, 0) for j in (-1, 0))


ground = new(FW * T, FH * T)
dirt_cell = {}
for ty in range(-PAD, H + PAD):
    for tx in range(-PAD, W + PAD):
        X, Y = (tx + PAD) * T, (ty + PAD) * T
        vs = [(tx, ty), (tx + 1, ty), (tx, ty + 1), (tx + 1, ty + 1)]
        w = tuple(int(is_water(*v)) for v in vs)
        if any(w):
            if all(w):
                t = WATER_TEX[(tx % 2) + (ty % 2) * 2].copy() if False else WATER_FILL[int(rnd('wf', tx, ty) * 8)]
            elif w in BANK:
                t = BANK[w]
            else:
                t = BANK[(1, 1, 1, 0)]
            ground.paste(t, (X, Y))
            continue
        gfill = GRASS_FILL[0] if rnd('gp', tx, ty) < 0.35 else GRASS_FILL[1 + int(rnd('gf', tx, ty) * 6)]
        d = tuple(int(is_dirt(*v)) for v in vs)
        if not any(d):
            ground.paste(gfill, (X, Y))
            continue
        dirt_cell[(tx, ty)] = sum(d)
        ground.paste(DIRT_FILL[int(rnd('df', tx, ty) ** 1.6 * 6)], (X, Y))
        g = tuple(1 - v for v in d)
        if g in GRASS_ON:
            ground.alpha_composite(GRASS_ON[g], (X, Y))
        elif any(g):                                   # 對角：兩個單角疊起來
            for i in range(4):
                if g[i]:
                    ground.alpha_composite(GRASS_ON[tuple(int(j == i) for j in range(4))], (X, Y))
        elif rnd('tuft', tx, ty) < 0.06 and not (FARM[0] < tx < FARM[2] and FARM[1] < ty < FARM[3]):
            ground.alpha_composite(cut(TER, 2, 7), (X, Y))

# ─────────────── 東邊的石頭小徑：不規則的石板，鋪在泥土上 ───────────────
STONE = [((0xc9, 0xc3, 0xb4), (0xa9, 0xa0, 0x93), (0x7d, 0x73, 0x6d)), ((0xb7, 0xb0, 0xa4), (0x9a, 0x91, 0x88), (0x70, 0x66, 0x64)), ((0xd8, 0xd2, 0xc0), (0xb8, 0xae, 0x9e), (0x88, 0x7c, 0x74))]


def flagstone(rx, ry, seed):
    """一塊石板：不規則的多邊形，上緣亮、下緣看得到厚度"""
    w, h = int(rx * 2 + 6), int(ry * 2 + 9)
    im = new(w, h)
    d = ImageDraw.Draw(im)
    top, mid, low = STONE[int(rnd(seed, 'c') * 3)]
    n = 7
    pts = [(w / 2 + math.cos(i / n * 6.283 + rnd(seed, i) * 0.5) * rx * (0.82 + rnd(seed, i, 'r') * 0.22), 3 + ry + math.sin(i / n * 6.283 + rnd(seed, i) * 0.5) * ry * (0.82 + rnd(seed, i, 'q') * 0.22)) for i in range(n)]
    off = lambda dx, dy: [(x + dx, y + dy) for x, y in pts]
    d.polygon(off(0, 3), fill=(0x4a, 0x36, 0x2a, 255), outline=(0x4a, 0x36, 0x2a, 255))
    d.polygon(off(0, 2), fill=low, outline=(0x4f, 0x42, 0x44, 255))
    d.polygon(off(0, 0), fill=mid, outline=(0x5c, 0x50, 0x50, 255))
    inner = Image.new('L', (w, h), 0)
    ImageDraw.Draw(inner).polygon([(w / 2 + (x - w / 2) * 0.8, 3 + ry + (y - 3 - ry) * 0.74 - 0.6) for x, y in pts], fill=255)
    im.paste(Image.new('RGBA', (w, h), top + (255,)), (0, 0), inner)
    for i in range(int(rx * ry / 9)):                   # 石頭上的小坑
        x, y = int(w / 2 + (rnd(seed, i, 'x') - .5) * rx * 1.1), int(3 + ry + (rnd(seed, i, 'y') - .5) * ry)
        im.putpixel((x, y), mid + (255,))
    return im


# 還沒擴建的農田：地上看得到翻好的土畦，擴建後會被菜圃蓋住
for o in town['objects']:
    if o['type'] == 'plot':
        so = sheet('Terrain/tilled_soil.png').crop((6, 4, 90, 88))
        paste(ground, so.crop(so.getbbox()), (o['x'] + PAD) * T - 7, (o['y'] + PAD) * T - 8)

placed = []
for k, pts in PATHS:
    if k != 'stone':
        continue
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        for i in range(int(L * 9)):
            t = i / (L * 9)
            nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
            o = (rnd('o', a, i) - .5) * 1.35
            x, y = (a[0] + (b[0] - a[0]) * t + nx * o) * T, (a[1] + (b[1] - a[1]) * t + ny * o) * T
            big = 0.55 + rnd('s', a, i) * 0.65
            rx, ry = 11 * big, 8 * big
            if all(((x - q[0]) / (rx + q[2])) ** 2 + ((y - q[1]) / (ry + q[3] + 1)) ** 2 > 0.86 for q in placed):
                placed.append((x, y, rx, ry))
for i, (x, y, rx, ry) in enumerate(sorted(placed, key=lambda q: q[1])):
    s = flagstone(rx, ry, i)
    paste(ground, s, x - s.width / 2 + PAD * T, y - s.height / 2 + PAD * T)

# ─────────────── 小花小草（走得過去、畫在地上） ───────────────
FL, WF, MU, RO = 'Terrain/flowers.png', 'Terrain/wildflowers_summer.png', 'Terrain/mushrooms.png', 'Terrain/Rocks, Grasslands.png'
blocked = set()
for o in town['objects']:
    if o['type'] in ('bugspot',):
        continue
    for yy in range(o['y'], o['y'] + o.get('h', 1)):
        for xx in range(o['x'], o['x'] + o.get('w', 1)):
            blocked.add((xx, yy))


def open_grass(tx, ty):
    return ch(tx, ty) == '.' and (tx, ty) not in dirt_cell and (tx, ty) not in blocked and not any(is_water(tx + i, ty + j) for i in (0, 1) for j in (0, 1))


for ty in range(1, H - 1):
    for tx in range(1, W - 1):
        if not open_grass(tx, ty):
            continue
        X, Y = (tx + PAD) * T, (ty + PAD) * T
        patch = noise('flower', tx, ty, 3.0)
        color = int(noise('fc', tx, ty, 7.0) * 9.99) % 5
        if patch > 0.60:                                # 一整片同色系的小野花
            for n in range(3):
                if rnd('wf', tx, ty, n) < 0.75:
                    c = int(rnd('wc', tx, ty, n) * 9)
                    r = color * 2 + int(rnd('wr', tx, ty, n) * 2)
                    f = sheet(WF).crop((c * 16, r * 16, c * 16 + 16, r * 16 + 16))
                    paste(ground, f, X + rnd('fx', tx, ty, n) * 20, Y + rnd('fy', tx, ty, n) * 20)
            if patch > 0.72 and rnd('big', tx, ty) < 0.45:
                paste(ground, cut(FL, [2, 5, 3, 1, 0][color], 3 + int(rnd('b2', tx, ty) * 2)), X + rnd('b3', tx, ty) * 20 - 10, Y + rnd('b4', tx, ty) * 20 - 10)
        elif rnd('grass', tx, ty) < 0.10:               # 高一點的草
            paste(ground, cut(FL, 9, 3 + int(rnd('g2', tx, ty) * 2)), X + rnd('gx', tx, ty) * 20 - 10, Y + rnd('gy', tx, ty) * 16 - 8)
        elif rnd('mush', tx, ty) < 0.07 and (tx < 4 or tx > 45 or ty < 3 or ty > 26):
            paste(ground, cut(MU, int(rnd('m1', tx, ty) * 3), int(rnd('m2', tx, ty) * 5)), X, Y)
        elif rnd('peb', tx, ty) < 0.035:
            paste(ground, cut(RO, 5, 7), X, Y)

# 岸邊的水草與池塘的睡蓮
for ty in range(-PAD, H + PAD):
    for tx in range(28, 48):
        if ch(tx, ty) not in '~o' or ch(tx, ty) == '=':
            continue
        cs = [is_water(tx + i, ty + j) for i in (0, 1) for j in (0, 1)]
        X, Y = (tx + PAD) * T, (ty + PAD) * T
        if ch(tx, ty) == 'o' and all(cs) and rnd('lily', tx, ty) < 0.75:
            i = int(rnd('l1', tx, ty) * 6)
            paste(ground, cut(PLANTS, 12 + i % 2, 2 + i // 2), X + rnd('lx', tx, ty) * 8 - 4, Y + rnd('ly', tx, ty) * 8 - 4)
        elif any(cs) and not all(cs) and rnd('rd', tx, ty) < (0.5 if ch(tx, ty) == 'o' else 0.3) and ty not in (13, 14, 15, 16) and (cs[0] or cs[2]) != (cs[1] or cs[3]):
            i = int(rnd('r1', tx, ty) * 6)
            left = cs[0] or cs[2]
            paste(ground, cut(PLANTS, 14 + i % 2, 2 + i // 2), X + (-8 if left else 8), Y)

# ─────────────── 樹 ───────────────
SHADOW = cut(TREES, 0, 2, 3, 2)            # 樹下的影子


def tree(kind):
    """回傳 96×128 的一棵樹（含影子），樹根在 (48, 118)"""
    im = new(96, 128)
    sx, sy, foot = {'tree1': (4, 0, 108), 'tree2': (7, 0, 114), 'dark1': (4, 8, 108), 'dark2': (7, 8, 114), 'pine': (4, 12, 107), 'pine2': (7, 12, 114)}[kind]
    paste(im, SHADOW, 0 + 6, 118 - 48)
    paste(im, cut(TREES, sx, sy, 3, 4 if sy < 12 else 4), 0, 118 - foot)
    return im


TREE = {k: tree(k) for k in ('tree1', 'tree2', 'dark1', 'dark2', 'pine', 'pine2')}
canopy = new(FW * T, FH * T)
spots = []
for r in range(-1, 60):                       # 交錯排列再加一點隨機，樹冠互相蓋住
    y = -PAD * T + r * 26
    for c in range(-1, 50):
        x = -PAD * T + c * 46 + (r % 2) * 23
        x += (rnd('tx', r, c) - .5) * 20
        y2 = y + (rnd('ty', r, c) - .5) * 14
        tx, ty = x / T, y2 / T
        if ch(math.floor(tx), math.floor(ty)) != '#' or (28.9 < tx < 37.1):
            continue
        if 0.2 < ty < H + 1.6 and -0.1 < tx < W + 0.1:   # 靠近邊界的那一排：樹根不能太裡面，免得樹冠蓋到路
            continue
        spots.append((y2, x))
# 溪流兩邊的缺口補幾棵
for x, y in ((28.6, 0.2), (37.2, 0.1), (28.4, 31.7), (37.3, 31.8), (29.2, -1.6), (36.6, -1.8), (29.0, 33), (36.9, 33)):
    spots.append((y * T, x * T))
for y, x in sorted(spots):
    edge = min(abs(y), abs(y - H * T), abs(x), abs(x - W * T)) < 70
    v = rnd('tk', round(x), round(y))
    kind = ('tree1' if v < .4 else 'tree2' if v < .62 else 'dark1' if v < .85 else 'pine') if edge else ('dark1' if v < .5 else 'dark2' if v < .72 else 'pine' if v < .9 else 'tree1')
    target = canopy if y > H * T else ground
    paste(target, TREE[kind], x - 48 + PAD * T, y - 118 + PAD * T)
# 樹林腳邊的灌木與蕨類，讓邊緣亂一點
for tx in range(0, W):
    for ty, base in ((1, 0), (H - 1, 1)):
        if ch(tx, ty) in WATER or 29 <= tx <= 36 or rnd('bs', tx, ty) > 0.38:
            continue
        i = rnd('bk', tx, ty)
        t = cut(PLANTS, int(i * 6), 0) if i < .55 else cut(PLANTS, 6 + int(i * 10) % 2, 0) if i < .8 else cut(FL, 9, int(i * 10) % 2)
        paste(ground, t, (tx + PAD) * T + rnd('bx', tx, ty) * 10 - 5, (ty + PAD) * T - 14 + rnd('by', tx, ty) * 22 - 6 + base * 8)
for ty in range(1, H):
    for tx in (0, W - 1):
        if rnd('bs2', tx, ty) > 0.3:
            continue
        paste(ground, cut(PLANTS, int(rnd('bk2', tx, ty) * 6), 1), (tx + PAD) * T + (1 if tx == 0 else -1) * (2 + rnd('bs3', ty) * 26), (ty + PAD) * T + rnd('bs4', ty) * 16 - 8)

# 房子落在地上的影子
def ground_shadow(x0, y0, x1, y1, a=70):
    s = Image.new('RGBA', (round((x1 - x0) * T), round((y1 - y0) * T)), (20, 26, 40, a))
    ground.alpha_composite(s, (round((x0 + PAD) * T), round((y0 + PAD) * T)))


ground_shadow(3.6, 9.0, 7.6, 9.12)


def save(im, name):
    im.save(os.path.join(OUT, name))
    print('assets/lpc/' + name, im.size)


save(ground, 'ground.png')
save(canopy, 'canopy.png')


# ─────────────── 物件 ───────────────
save(TREE['tree1'], 'tree1.png')
save(TREE['tree2'], 'tree2.png')
save(TREE['pine'], 'pine.png')
st = new(64, 48)
paste(st, sheet(TREES).crop((24, 426, 72, 470)), 8, 4)
save(st, 'stump.png')
r1 = new(64, 64); paste(r1, cut(RO, 4, 4, 2, 2), 0, 0); save(r1, 'rock1.png')
save(cut(RO, 2, 7, 2, 1), 'rock2.png')
save(cut(RO, 4, 7), 'rock3.png')
for n, (cx, cy) in enumerate(((1, 0), (3, 0), (5, 0), (0, 0)), 1):
    save(cut(FL, cx, cy), f'rose{n}.png')
save(cut(PLANTS, 4, 0), 'fern.png')
FUR = 'Objects/Furniture/'


def trim_to(path, box, w, h):
    """剪下 box（像素），去掉空白，底部置中放進 w×h"""
    im = sheet(path).crop(box)
    im = im.crop(im.getbbox())
    o = new(w, h)
    paste(o, im, (w - im.width) // 2, h - im.height)
    return o


save(trim_to(FUR + 'Barrel.png', (0, 0, 32, 64), 32, 48), 'barrel.png')
save(trim_to(FUR + 'Crate.png', (0, 0, 32, 64), 32, 48), 'crate.png')
save(trim_to(FUR + 'Planter.png', (128, 32, 160, 96), 32, 64), 'planter.png')

# 柵欄：10 格長
FE = 'Structure/Fences/Plain Fence A.png'
fence = new(320, 32)
for i in range(10):
    paste(fence, cut(FE, 0 if i == 0 else 2 if i == 9 else 1, 2), i * 32, 0)
save(fence, 'fence.png')

# 高草叢：14 格長，草、灌木、蕨類亂亂地混在一起
reeds = new(14 * T, round(2.5 * T))
items = []
for i in range(46):
    x = i * 9.9 + rnd('rx', i) * 10 - 12
    y = 78 - rnd('ry', i) * 26
    items.append((y, x, rnd('rk', i), i))
for y, x, k, i in sorted(items):
    if k < .46:
        g = cut(PLANTS, 11 + i % 3, 0, 1, 1.7)
    elif k < .66:
        g = cut(PLANTS, 8 + i % 3, 2, 1, 1.4)
    elif k < .8:
        g = cut(PLANTS, 2 + i % 4, 0)
    elif k < .92:
        g = cut(FL, 9, i % 2)
    else:
        g = cut(PLANTS, 8 + i % 3, 0.5, 1, 1.2)
    paste(reeds, g, max(-4, min(14 * T - 28, x)), y - g.height)
save(reeds, 'reeds.png')

# 可以翻找的草叢：兩叢灌木加上紅色的小果子
bush = new(48, 40)
paste(bush, cut(FL, 9, 0), 0, 6); paste(bush, cut(FL, 9, 1), 15, 1); paste(bush, cut(FL, 9, 0), 9, 9)
for x, y in ((9, 17), (17, 24), (26, 13), (33, 21), (24, 30), (13, 28), (36, 12)):
    bush.putpixel((x, y), (0xff, 0xb0, 0x90, 255))
    for dx, dy in ((1, 0), (0, 1), (1, 1)):
        bush.putpixel((x + dx, y + dy), (0xd8, 0x3a, 0x3a, 255))
save(bush, 'bush.png')

# ── 房子：LPC 的整棟房子，加上門、招牌、遮雨棚；*-night 是窗戶亮燈的版本 ──
DOOR64, DOOR48 = 'Structure/Doors/32x64px Doors/15 Panel Door A.png', 'Structure/Doors/32x48px Doors/12 Panel Door A.png'


def put_door(im, path, row, right, x0, y0, x1, y1):
    """把關著的門放進門洞（row：第幾種木色；right：用右半邊的彩色門）"""
    rh = 128 if path == DOOR64 else 96
    x = 672 if right else 224
    d = sheet(path).crop((x, row * rh, x + 32, row * rh + rh))
    d = d.crop(d.getbbox())
    o = new(x1 - x0, y1 - y0)
    paste(o, d, (o.width - d.width) // 2, o.height - d.height)
    im.alpha_composite(o, (x0, y0))


def light_up(im, boxes):
    """窗戶裡的黑玻璃換成燈光"""
    o = im.copy()
    for x0, y0, x1, y1 in boxes:
        for y in range(y0, y1):
            for x in range(x0, x1):
                c = o.getpixel((x, y))
                if c[3] and max(c[:3]) < 46:
                    k = (y - y0) / (y1 - y0)
                    o.putpixel((x, y), (255, int(224 - 50 * k), int(140 - 60 * k), 255))
    return o


FONT = {'C': '0111,1000,1000,1000,0111', 'A': '0110,1001,1111,1001,1001', 'S': '0111,1000,0110,0001,1110', 'I': '1,1,1,1,1', 'N': '1001,1101,1011,1001,1001',
        'O': '0110,1001,1001,1001,0110', 'H': '1001,1001,1111,1001,1001', 'P': '1110,1001,1110,1000,1000'}


def text(im, s, x, y, col, sh=None):
    for c in s:
        g = FONT[c].split(',')
        for j, row in enumerate(g):
            for i, b in enumerate(row):
                if b == '1':
                    if sh:
                        im.putpixel((x + i, y + j + 1), sh)
                    im.putpixel((x + i, y + j), col)
        x += len(g[0]) + 1


INK, GOLD, CREAM = (0x2a, 0x17, 0x22, 255), (0xf2, 0xb8, 0x4b, 255), (0xf3, 0xe3, 0xc3, 255)


def sign(w, h, bg, label, bulbs=False):
    im = new(w, h)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, w - 1, h - 1), fill=INK)
    d.rectangle((1, 1, w - 2, h - 2), fill=(0xb5, 0x6b, 0x2b, 255))
    d.rectangle((3, 3, w - 4, h - 4), fill=bg, outline=INK)
    tw = sum(len(FONT[c].split(',')[0]) + 1 for c in label) - 1
    text(im, label, (w - tw) // 2, (h - 5) // 2, CREAM if not bulbs else (255, 236, 160, 255), INK)
    if bulbs:
        for x in range(2, w - 1, 4):
            for y in (1, h - 2):
                im.putpixel((x, y), (255, 240, 170, 255))
    return im


hut = sheet('Structure/Structures/Brick House B.png').copy()
put_door(hut, DOOR64, 0, False, 96, 134, 130, 192)
win = [(50, 134, 78, 168), (84, 80, 108, 96)]
for n, im in (('hut', hut), ('hut-night', light_up(hut, win))):
    save(im.crop((23, 0, 167, 192)), n + '.png')

mk = sheet('Structure/Structures/Paneled House A.png').copy()
put_door(mk, DOOR48, 1, True, 111, 78, 145, 128)
d = ImageDraw.Draw(mk)                                    # 窗上的條紋遮雨棚
for x in range(24, 82):
    k = ((x - 24) // 8) % 2
    top = 66
    d.line((x, top, x, top + 12 + (2 if 1 < (x - 24) % 8 < 6 else 0)), fill=((0xf3, 0xe3, 0xc3, 255) if k else (0xb5, 0x3a, 0x2e, 255)))
    d.line((x, top + 9, x, top + 12), fill=((0xcf, 0xb4, 0x8f, 255) if k else (0x7e, 0x22, 0x22, 255)))
d.line((24, 65, 81, 65), fill=INK); d.line((23, 66, 23, 77), fill=INK); d.line((82, 66, 82, 77), fill=INK)
for x in range(24, 82):
    d.point((x, 79 if not 1 < (x - 24) % 8 < 6 else 81), fill=INK)
sg = sign(34, 13, (0x3a, 0x5a, 0x40, 255), 'SHOP')
mk.alpha_composite(sg, (111, 50))
for n, im in (('market', mk), ('market-night', light_up(mk, [(30, 74, 76, 106)]))):
    save(im, n + '.png')

cs = sheet('Structure/Structures/Brick House A.png').copy()
put_door(cs, DOOR48, 0, True, 64, 127, 96, 176)
cs.alpha_composite(sign(48, 15, (0x6a, 0x1e, 0x3a, 255), 'CASINO', True), (56, 101))
cwin = [(114, 128, 142, 160), (178, 96, 206, 126)]
for n, im in (('casino', cs), ('casino-night', light_up(cs, cwin))):
    save(im.crop((24, 0, 232, 200)), n + '.png')

# ── 許願樹：LPC 的樹冠染成粉、紫、青、金，疊成一棵大樹 ──
RAMP = {'pink': '4a1f3d 8a2f5c c9517f ee86a4 ffc2cf', 'purple': '2c1f52 51388c 7d5cc0 a98ae0 d8c4f7', 'teal': '123a4a 1f6670 37978f 72c9b0 bdeed3', 'gold': '5a2f1c 97581f d18a2b f0bb4e fbe7a0'}


def tint(im, ramp):
    cols = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in RAMP[ramp].split()]
    o = im.copy()
    px = o.load()
    for y in range(o.height):
        for x in range(o.width):
            c = px[x, y]
            if c[3]:
                l = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 150
                l = max(0, min(.999, l)) * 4
                i = int(l)
                k = round((l - i) * 2) / 2
                px[x, y] = tuple(int(cols[i][n] + (cols[i + 1][n] - cols[i][n]) * k) for n in range(3)) + (c[3],)
    return o


puff = sheet(TREES).crop((416, 0, 512, 96)); puff = puff.crop(puff.getbbox())      # 只有樹冠、沒有樹幹
small = puff.resize((70, 58), Image.NEAREST)
wt = new(192, 192)
sh = SHADOW.resize((150, 60), Image.NEAREST); paste(wt, sh, 21, 134)
trunk = sheet(TREES).crop((256, 0, 320, 0)) if False else None
tk = sheet(TREES).crop((24, 426, 72, 470)); tk = tk.crop(tk.getbbox())             # 粗樹根
bark = sheet(TREES).crop((40, 490, 56, 540))
for yy in range(92, 156, 2):                               # 樹幹：把樹皮橫向接寬，往上越細
    w = 40 - (156 - yy) // 8
    seg = new(w, 2)
    for x in range(0, w):
        seg.paste(bark.crop(((0 if x == 0 else 15 if x == w - 1 else 1 + x % 14), (yy - 92) % 48, (1 if x == 0 else 16 if x == w - 1 else 2 + x % 14), (yy - 92) % 48 + 2)), (x, 0))
    paste(wt, seg, 96 - w // 2, yy)
tk2 = tk.resize((round(tk.width * 1.5), round(tk.height * 1.2)), Image.NEAREST)
paste(wt, tk2, 96 - tk2.width // 2, 184 - tk2.height)
for x, y, c, big in ((48, -2, 'purple', 1), (6, 20, 'teal', 1), (92, 16, 'gold', 1), (50, 24, 'pink', 1), (0, 52, 'pink', 1), (98, 50, 'purple', 1), (26, 62, 'gold', 0), (100, 74, 'teal', 0), (60, 60, 'teal', 1), (44, 86, 'purple', 0), (86, 84, 'pink', 0)):
    paste(wt, tint(puff if big else small, c), x, y)
dd = ImageDraw.Draw(wt)
for i, (x, y, l) in enumerate(((22, 122, 12), (42, 134, 14), (64, 142, 10), (128, 140, 12), (150, 130, 14), (172, 124, 10))):   # 垂掛的許願牌
    dd.line((x, y, x, y + l), fill=INK)
    dd.rectangle((x - 4, y + l, x + 4, y + l + 11), fill=INK)
    dd.rectangle((x - 3, y + l + 1, x + 3, y + l + 10), fill=[(0xff, 0xe4, 0xec, 255), (0xe9, 0xdf, 0xff, 255), (0xff, 0xf3, 0xcf, 255), (0xd9, 0xf5, 0xea, 255)][i % 4])
    dd.line((x - 2, y + l + 4, x + 2, y + l + 4), fill=(0x9a, 0x80, 0x90, 255)); dd.line((x - 2, y + l + 7, x + 1, y + l + 7), fill=(0x9a, 0x80, 0x90, 255))
save(wt, 'wish-tree.png')

# ── 人物：身體、鞋、褲、襯衫、背心外套、頭、頭髮一層一層疊起來（LPC 的紙娃娃系統） ──
C_, M_ = 'Characters/', 'Characters/Clothing/Masculine, Thin/'
hero = new(512, 256)
for f in (C_ + 'Body/Body 02 - Masculine, Thin/Ivory', M_ + 'Feet/Shoes 01 - Shoes/Leather', M_ + 'Legs/Pants 03 - Pants/Charcoal', M_ + 'Torso/Shirt 01 - Longsleeve Shirt/White',
          M_ + 'Torso 2/Sweater 01 - Cardigan/Denim', C_ + 'Head/Head 02 - Masculine/Ivory', C_ + 'Hair/Short 04 - Cowlick/Raven'):
    hero.alpha_composite(sheet(f + '/Walk.png'))
foot = new(512, 256)                                       # 腳下的影子
for r in range(4):
    for c in range(8):
        ImageDraw.Draw(foot).ellipse((c * 64 + 20, r * 64 + 55, c * 64 + 44, r * 64 + 63), fill=(20, 26, 40, 90))
foot.alpha_composite(hero)
save(foot, 'hero.png')

# ── 水流：半透明的水光，往下流（溪）或原地閃（池塘） ──
flow, pond = new(256, 32), new(256, 32)
lines = [(int(rnd('fl', i) * 30) + 1, int(rnd('fm', i) * 32), 3 + int(rnd('fn', i) * 6), rnd('fo', i)) for i in range(7)]
for f in range(8):
    for x, y, l, k in lines:
        for j in range(l):
            yy = (y + f * 4 + j) % 32
            flow.putpixel((f * 32 + x, yy), (0x8f, 0xd8, 0xdc, 150) if k > .6 and 0 < j < l - 1 else (0x3f, 0xa6, 0xb4, 170))
    for i in range(3):
        x, y = 4 + int(rnd('px', i) * 22), 4 + int(rnd('py', i) * 24)
        a = max(0, math.sin((f / 8 + i / 3) * 6.283))
        for dx in range(-2, 3):
            pond.putpixel((f * 32 + x + dx, y), (0x9f, 0xe0, 0xe2, int(150 * a)))
save(flow, 'flow.png')
save(pond, 'ripple.png')

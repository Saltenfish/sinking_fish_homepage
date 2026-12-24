#!/usr/bin/env python3
"""用 LPC Revised 組出各個畫面的背景（書房、商店、石室、池塘、釣魚），以及介面用的像素框。

用法：  LPC_DIR=/某處/LPC python3 tools/make_lpc_scenes.py     （素材與授權說明見 make_lpc_map.py、assets/lpc/CREDITS.md）
輸出：  assets/lpc/scene-*.png、assets/ui/frame.png 等（介面框是自己畫的，不是 LPC）
"""
import contextlib
import io
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
with contextlib.redirect_stdout(io.StringIO()):
    from make_lpc_map import *  # noqa: F401,F403,E402
    from make_lpc_map import BANK, FL, GRASS_FILL, INK, PLANTS, RO, TREE, WATER_FILL, cut, new, paste, rnd, sheet, save  # noqa: E402
UI = os.path.join(ROOT, 'assets', 'ui')
W1, H1 = 640, 400


def tile(im, t, x0, y0, x1, y1):
    for y in range(y0, y1, t.height):
        for x in range(x0, x1, t.width):
            im.alpha_composite(t.crop((0, 0, min(t.width, x1 - x), min(t.height, y1 - y))), (x, y))


def px(path, x0, y0, x1, y1):
    return sheet(path).crop((x0, y0, x1, y1))


def shade(im, x0, y0, x1, y1, a):
    im.alpha_composite(Image.new('RGBA', (x1 - x0, y1 - y0), (30, 14, 30, a)), (x0, y0))


CAB, FUR = 'Objects/Furniture/Cabinet.png', 'Objects/Furniture/'


def room(paper, floor, panel_y):
    """牆在上面、木地板在下面的室內（牆高 116 像素）"""
    im = new(W1, H1)
    tile(im, floor, 0, 116, W1, H1)
    tile(im, px('Structure/Walls/Floral Wallpaper B.png', *paper), 0, 0, W1, 86)
    tile(im, px('Structure/Walls/Half-Wall Paneling A.png', 0, panel_y, 96, panel_y + 32), 0, 84, W1, 116)
    shade(im, 0, 0, W1, 6, 120)
    shade(im, 0, 116, W1, 122, 70)
    shade(im, 0, 122, W1, 126, 35)
    return im


def study():
    im = room((96, 256, 192, 342), px('Structure/Floor/Wood Floor A.png', 32, 0, 64, 96), 0)
    for i in range(20):                                # 牆邊一整排書櫃
        c = (2 + int(rnd('bk', i) * 3)) * 32 if i % 4 else 32
        paste(im, px(CAB, c, 112, c + 32, 184), i * 32, 52)
    shade(im, 0, 124, W1, 130, 80)
    rug = sheet(FUR + 'Rugs/Swirling Vine Rug.png')
    print('rug', rug.size)
    paste(im, px(FUR + 'Fireplace.png', 0, 0, 96, 96), 272, 36)
    return im


def shop():
    im = room((0, 256, 96, 342), px('Structure/Floor/Wood Floor A.png', 96, 0, 128, 96), 64)
    for i in range(20):
        if 8 <= i <= 11:
            continue
        c = 32 if i % 3 else 96
        paste(im, px(CAB, c, 112, c + 32, 184), i * 32, 52)
    paste(im, px(FUR + 'Shelf.png', 0, 0, 96, 32), 272, 20)
    for i, (sx, sy) in enumerate(((0, 64), (32, 64), (0, 96), (32, 96))):          # 架子上的花瓶
        paste(im, px('Objects/Small Items/Flowers.png', sx, sy, sx + 32, sy + 32), 262 + i * 24, -4)
    boxes = [('Herbs & Spices.png', c, y) for y in (96, 256) for c in (0, 64, 96, 160, 224, 352)] + [('Nuts.png', c, 96) for c in (0, 64, 160)] + [('Grains, Grasses.png', c, 96) for c in (32, 128, 224)] + [('Vegetables B.png', 32, 96), ('Vegetables B.png', 64, 96)]
    for side in (0, 1):                                 # 兩側擺滿蔬果箱
        for r in range(4):
            for c in range(3):
                f, bx, by = boxes[(side * 11 + r * 5 + c * 3) % len(boxes)]
                x = 8 + c * 34 if side == 0 else W1 - 42 - c * 34
                paste(im, px('Objects/Small Items/Food/' + f, bx, by, bx + 32, by + 64), x, 150 + r * 62)
    return im


def shrine():
    im = new(W1, H1)
    tile(im, px('Structure/Floor/Tile A.png', 64, 32, 96, 64), 0, 110, W1, H1)
    tile(im, px('Structure/Walls/Jagged Stone Walls.png', 0, 96, 96, 192), 0, 14, W1, 110)
    tile(im, px('Structure/Walls/Jagged Stone Walls.png', 0, 96, 96, 110), 0, 0, W1, 14)
    shade(im, 0, 110, W1, 120, 110)
    for x in (40, 136, 472, 568):
        paste(im, px('Structure/Pillars/Stone Pillar A.png', 96, 0, 128, 96), x, 60)
        glow = new(120, 120)
        for r in range(56, 4, -6):
            ImageDraw.Draw(glow).ellipse((60 - r, 60 - r, 60 + r, 60 + r), fill=(150, 110, 230, 16))
        paste(im, glow, x - 44, 90)
    return im


def pond():
    im = new(W1, H1)
    for ty in range(13):
        for tx in range(20):
            im.paste(WATER_FILL[int(rnd('pw', tx, ty) * 8)], (tx * 32, ty * 32)) if ty > 1 else im.paste(GRASS_FILL[int(rnd('pg', tx, ty) * 7)], (tx * 32, ty * 32))
    for tx in range(20):
        im.paste(BANK[(0, 0, 1, 1)], (tx * 32, 64))
        k = rnd('pf', tx)
        if k < .45:
            paste(im, cut(FL, int(k * 20), int(k * 97) % 3), tx * 32, 16 + k * 40)
        elif k < .8:
            paste(im, cut(PLANTS, 11 + int(k * 100) % 3, 0, 1, 1.7), tx * 32, 8)
    for i in range(46):
        x, y = rnd('lx', i) * 640 - 10, 110 + rnd('ly', i) * 290
        if 150 < x < 460 and rnd('lk', i) < .5:
            continue
        j = i % 6
        paste(im, cut(PLANTS, 12 + j % 2, 2 + j // 2), x, y)
    for i in range(18):
        paste(im, cut(PLANTS, 14 + i % 2, 2 + i % 3), rnd('rx', i) * 620, 96 + rnd('ry', i) * 20)
    return im


def camp():
    """營地：樹林邊的草地，中間留給木板"""
    im = new(W1, H1)
    for ty in range(13):
        for tx in range(20):
            im.paste(GRASS_FILL[int(rnd('cg', tx, ty) * 7)], (tx * 32, ty * 32))
    for i in range(46):
        x, k = rnd('cf', i) * 620, rnd('ck', i); y = 150 + rnd('cy', i) * 240
        paste(im, cut(FL, int(k * 30) % 9, 3 + i % 2) if k < .6 else cut(PLANTS, int(k * 60) % 6, 0), x, y)
    for y, x, k in sorted((rnd('cty', i) * 120 - 20, (i * 41) % 700 - 40, rnd('ctk', i)) for i in range(52)):
        paste(im, TREE['tree1' if k < .4 else 'tree2' if k < .6 else 'dark1' if k < .85 else 'pine'], x - 48, y - 30)
    return im


def fishing_sea():
    """海釣：跟溪邊同一個構圖，四周是海，遠處顏色深"""
    im = new(1024, 704)
    deep = lambda vx, vy: vy < 5 + noise('sd', vx, 0, 4) * 3
    DEEP = SAND_DEEP  # noqa: F405
    for ty in range(22):
        for tx in range(32):
            c = tuple(int(deep(x, y)) for y in (ty, ty + 1) for x in (tx, tx + 1))
            im.paste(DEEP.get(c, cut(TER, 1, 24)) if any(c) else WATER_FILL[int(rnd('fw', tx, ty) * 8)], (tx * 32, ty * 32))
    CL = sheet('Terrain/Rocks, Cliffs.png')
    for x, y, b in ((40, 330, (0, 0, 64, 92)), (800, 210, (64, 0, 118, 64)), (900, 520, (0, 96, 64, 128)), (110, 560, (128, 0, 192, 60)), (660, 600, (64, 96, 120, 128))):
        d = ImageDraw.Draw(im); q = CL.crop(b); d.ellipse((x - 6, y + q.height - 14, x + q.width + 6, y + q.height + 6), fill=(214, 243, 246, 255)); d.ellipse((x - 2, y + q.height - 14, x + q.width + 2, y + q.height + 2), fill=(30, 96, 118, 255)); paste(im, q, x, y)
    pier(im)
    return im


def fishing():
    """1024×704；人物站的點是 (288, 400)，畫面以它為準擺放"""
    im = new(1024, 704)
    for ty in range(22):
        for tx in range(32):
            im.paste(GRASS_FILL[int(rnd('fg', tx, ty) * 7)] if ty < 4 else WATER_FILL[int(rnd('fw', tx, ty) * 8)], (tx * 32, ty * 32))
    edge = [4 + int(noise('fe', x, 0, 4) * 2.2) for x in range(33)]
    for tx in range(32):
        for ty in range(3, 8):
            c = tuple(int(y > edge[x]) for y in (ty, ty + 1) for x in (tx, tx + 1))
            im.paste(BANK.get(c, WATER_FILL[0] if all(c) else GRASS_FILL[0]), (tx * 32, ty * 32)) if any(c) else im.paste(GRASS_FILL[int(rnd('fh', tx, ty) * 7)], (tx * 32, ty * 32))
    sp = sorted((rnd('ty', i) * 70 - 10, (i * 37) % 1060 - 40, rnd('tk', i)) for i in range(60))
    for y, x, k in sp:
        paste(im, TREE['tree1' if k < .4 else 'tree2' if k < .6 else 'dark1' if k < .85 else 'pine'], x - 48, y - 60)
    for tx in range(32):
        k = rnd('ff', tx)
        if k < .3:
            paste(im, cut(FL, int(k * 30), 3 + tx % 2), tx * 32 + 4, 104)
        elif k < .45:
            paste(im, cut(PLANTS, 11 + tx % 3, 0, 1, 1.7), tx * 32, 84)
    for i in range(26):
        x, y = rnd('gx', i) * 1000, 210 + rnd('gy', i) * 480
        if 220 < x < 720 and 280 < y < 520:
            continue
        paste(im, cut(PLANTS, 12 + i % 2, 2 + i % 3), x, y)
    for x, y, b in ((90, 430, (4, 4, 2, 2)), (700, 250, (2, 7, 2, 1)), (820, 560, (4, 4, 2, 2)), (150, 260, (2, 7, 2, 1))):
        paste(im, cut(RO, *b), x, y)
    pier(im)
    return im


def pier(im):
    br = px('Structure/Bridges/Wood Bridge A - Rails.png', 0, 96, 96, 192)     # 棧橋：從下面伸到水中央
    deck = br.crop((6, 24, 90, 72))
    s = Image.new('RGBA', (92, 330), (20, 40, 70, 90)); im.alpha_composite(s, (252, 384))
    for y in range(384, 704, 48):
        im.alpha_composite(deck.crop((0, 0, 84, min(48, 704 - y))), (246, y))
    d = ImageDraw.Draw(im)
    d.rectangle((246, 382, 329, 385), fill=INK)
    for y in range(384, 704, 64):
        for x in (240, 326):
            d.rectangle((x, y - 8, x + 9, y + 22), fill=INK); d.rectangle((x + 1, y - 7, x + 8, y + 21), fill=(0x8a, 0x55, 0x38, 255))
            d.rectangle((x + 1, y - 7, x + 8, y - 4), fill=(0xc9, 0x92, 0x5e, 255)); d.rectangle((x + 7, y - 3, x + 8, y + 21), fill=(0x5e, 0x36, 0x2a, 255))
    paste(im, px('Objects/Small Items/Buckets.png', 0, 32, 32, 64), 250, 424)


st_, sh_ = study(), shop()
shade(st_, 0, 0, W1, H1, 95); shade(sh_, 0, 0, W1, H1, 60)      # 壓暗一點，前面的木框才跳得出來
save(st_, 'scene-study.png'); save(sh_, 'scene-shop.png'); save(shrine(), 'scene-shrine.png'); save(pond(), 'scene-pond.png'); save(fishing(), 'scene-fishing.png'); save(fishing_sea(), 'scene-fishing-sea.png')
cp_ = camp(); shade(cp_, 0, 0, W1, H1, 70); save(cp_, 'scene-camp.png')
rp = sheet('FX/WaterRipple.png'); print('ripple', rp.size, sheet('FX/Splash.png').size)
save(sheet('FX/Splash.png'), 'fx-splash.png'); save(rp, 'fx-ripple.png')

# ─────────────── 介面框（9 宮格，CSS 用 border-image） ───────────────
INKC, D, M, L, HI, G, GD = '#2a1722', '#5e3427', '#8a4f34', '#b5764a', '#d9a068', '#f2b84b', '#a8691f'


def frame():
    im = Image.new('RGBA', (48, 48), INKC)
    d = ImageDraw.Draw(im)
    d.rectangle((1, 1, 46, 46), fill=L); d.rectangle((2, 2, 46, 46), fill=D); d.rectangle((2, 2, 45, 45), fill=M)
    d.line((2, 2, 45, 2), fill=HI); d.line((2, 2, 2, 45), fill=L)
    for i in range(12, 36, 1):                       # 木紋
        if i % 7 in (0, 1, 2):
            d.point((i, 5), fill=D); d.point((i + 2, 42), fill=D)
        if i % 6 in (0, 1):
            d.point((5, i), fill=D); d.point((42, i + 1), fill=D)
    d.rectangle((8, 8, 39, 39), fill=INKC); d.rectangle((9, 9, 38, 38), outline=GD); d.line((9, 38, 38, 38), fill=G); d.line((38, 9, 38, 38), fill=G)
    d.rectangle((10, 10, 37, 37), fill=INKC); d.rectangle((11, 11, 36, 36), fill=(0, 0, 0, 0))
    for cx in (0, 1):                                # 四角的金屬包角
        for cy in (0, 1):
            c = new(13, 13); q = ImageDraw.Draw(c)
            q.polygon([(0, 0), (12, 0), (12, 4), (4, 12), (0, 12)], fill=INKC)
            q.polygon([(1, 1), (11, 1), (11, 3), (3, 11), (1, 11)], fill=GD)
            q.line((1, 1, 11, 1), fill='#ffe08a'); q.line((1, 1, 1, 11), fill=G); q.rectangle((3, 3, 5, 5), fill=INKC); q.point((3, 3), fill='#ffe08a')
            if cx: c = c.transpose(Image.FLIP_LEFT_RIGHT)
            if cy: c = c.transpose(Image.FLIP_TOP_BOTTOM)
            im.paste(c, (35 * cx, 35 * cy), c)
    return im


def nine(size, line, light, face, dark, notch=True):
    """按鈕類的小框：外框、上緣亮、下緣厚"""
    im = new(size, size); d = ImageDraw.Draw(im); e = size - 1
    d.rectangle((0, 0, e, e), fill=line); d.rectangle((1, 1, e - 1, e - 1), fill=face)
    d.line((1, 1, e - 1, 1), fill=light); d.line((1, 1, 1, e - 3), fill=light)
    d.rectangle((1, e - 2, e - 1, e - 1), fill=dark)
    if notch:
        for x in (0, e):
            for y in (0, e):
                im.putpixel((x, y), (0, 0, 0, 0))
    return im


def slot(line, inner, sh, hi):
    im = new(16, 16); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 15, 15), fill=line); d.rectangle((1, 1, 14, 14), fill=inner); d.line((1, 1, 14, 1), fill=sh); d.line((1, 2, 14, 2), fill=sh); d.line((1, 1, 1, 14), fill=sh)
    d.line((2, 14, 14, 14), fill=hi); d.line((14, 3, 14, 14), fill=hi)
    for x in (0, 15):
        for y in (0, 15):
            im.putpixel((x, y), (0, 0, 0, 0))
    return im


def pick():
    """選取框：四個金色的角"""
    im = new(24, 24)
    for cx in (0, 1):
        for cy in (0, 1):
            c = new(8, 8); q = ImageDraw.Draw(c)
            q.rectangle((0, 0, 7, 3), fill=INKC); q.rectangle((0, 0, 3, 7), fill=INKC); q.rectangle((1, 1, 6, 2), fill=G); q.rectangle((1, 1, 2, 6), fill=G); q.line((1, 1, 6, 1), fill='#ffe9a8')
            if cx: c = c.transpose(Image.FLIP_LEFT_RIGHT)
            if cy: c = c.transpose(Image.FLIP_TOP_BOTTOM)
            im.paste(c, (16 * cx, 16 * cy), c)
    return im


paper = Image.new('RGBA', (64, 64), '#f3e2bd')
for i in range(150):
    x, y = int(rnd('pp', i) * 63), int(rnd('pq', i) * 64)
    c = '#ead5a8' if i % 3 else '#f9edd0'
    ImageDraw.Draw(paper).line((x, y, x + int(rnd('pl', i) * 2), y), fill=c)
wood = Image.new('RGBA', (96, 48), '#6e3f2c')
wd = ImageDraw.Draw(wood)
for r in range(3):
    y = r * 16
    wd.line((0, y, 95, y), fill='#8a5438'); wd.line((0, y + 15, 95, y + 15), fill='#3f2219')
    for i in range(9):
        x, l = int(rnd('wx', r, i) * 92), 4 + int(rnd('wl', r, i) * 16)
        wd.line((x, y + 3 + int(rnd('wy', r, i) * 10), min(95, x + l), y + 3 + int(rnd('wy', r, i) * 10)), fill='#5e3427' if i % 2 else '#7d4a34')
    wd.line((20 + r * 31, y + 1, 20 + r * 31, y + 15), fill='#3f2219')
for n, im in {'frame': frame(), 'paper': paper, 'wood': wood, 'btn': nine(16, INKC, '#ffe3a6', '#e9b765', '#a86a35'), 'btn-go': nine(16, INKC, '#a9d56a', '#5f9a3c', '#36622b'),
              'btn-no': nine(16, INKC, '#f08a6a', '#bf4334', '#7a2226'), 'btn-off': nine(16, '#6b5a50', '#d8c9a6', '#c4b18d', '#9b8768'), 'btn-dark': nine(16, INKC, '#8a5a78', '#55304a', '#371c30'),
              'btn-magic': nine(16, '#22123f', '#c9a8ff', '#6d48bd', '#40277f'), 'slot': slot(INKC, '#d9bf8d', '#a98556', '#f0dcb0'), 'slot-dark': slot(INKC, '#a98a66', '#7d5c42', '#bfa179'), 'pick': pick(),
              'plate': nine(16, INKC, '#fff6dc', '#f3e2bd', '#c9a873')}.items():
    im.save(os.path.join(UI, n + '.png'))
print('ok')

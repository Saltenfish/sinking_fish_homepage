#!/usr/bin/env python3
"""賭場與成就小屋的房間圖、許願樹畫面的背景，用開源素材的地毯、壁紙、櫥櫃、酒櫃、撲克牌與荷官組成；
機台、牌桌、轉盤照同樣的畫法（六階色、左上受光、深色外框）補畫。

用法：  LPC_DIR=… SUPERPOWERS_DIR=… python3 tools/make_open_rooms.py     （來源與授權見 make_wish_tree.py）
位置和 js/data/rooms.js 一致；換了位置兩邊都要改。輸出到 assets/rooms/、assets/ui/suit-*.png、assets/lpc/scene-tree.png
"""
import glob
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_wish_tree as M  # noqa: E402
L, ROOT, SP = M.L, M.ROOT, M.SP
rnd, new, paste, sheet = L.rnd, L.new, L.paste, L.sheet
INK = M.INK


def ramp(s):
    return [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for c in s.split()]


WOOD = ramp('3f2219 5e3427 7d4a34 9c6243 bf8558 e0ae7c')
RED = ramp('4a1020 7a1a28 a82a30 cf4640 ea7458 ffb08a')
GOLD = ramp('6b3d14 a8691f d9952f f2b84b ffe08a fff6d0')
FELT = ramp('123a34 1a5140 236b4c 2f8257 459a66 6fbb82')
NAVY = ramp('17122a 251d40 362b58 4e4178 6f609e 9a8cc4')
STEEL = ramp('3a3a4c 5a5c70 82869a acb2c2 d4dae4 ffffff')
LEATHER = ramp('3a1c1a 5a2c22 7e4230 a35d40 c88058 e8ae80')
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16


def shaded(w, h, r, f, dither=.55):
    """依 f(x, y)（0～1 的陣列）上色：六階色＋少量網點"""
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    v = np.clip(f(xx, yy), 0, .999) * len(r) + (BAYER[(yy.astype(int)) % 4, (xx.astype(int)) % 4] - .5) * dither
    a = np.array(r, 'uint8')[np.clip(v, 0, len(r) - 1).astype(int)]
    return Image.fromarray(a, 'RGBA')


def box(im, x0, y0, x1, y1, r, base=.5, line=INK, bev=1):
    """一塊有厚度的板子：上緣和左緣亮、下緣和右緣暗，中間微微漸層"""
    w, h = x1 - x0 + 1, y1 - y0 + 1
    im.paste(shaded(w, h, r, lambda x, y: base + .1 - y / h * .2), (x0, y0))
    d = ImageDraw.Draw(im)
    hi, lo = r[min(5, int(base * 6) + 2)], r[max(0, int(base * 6) - 2)]
    for i in range(1, bev + 1):
        d.line((x0 + i, y0 + i, x1 - i, y0 + i), fill=hi); d.line((x0 + i, y0 + i, x0 + i, y1 - i), fill=hi)
        d.line((x0 + i, y1 - i, x1 - i, y1 - i), fill=lo); d.line((x1 - i, y0 + i, x1 - i, y1 - i), fill=lo)
    d.rectangle((x0, y0, x1, y1), outline=line)


def cyl(im, x0, y0, x1, y1, r, line=INK):
    """直立的圓柱：左邊亮、右邊暗"""
    w, h = x1 - x0 + 1, y1 - y0 + 1
    im.paste(shaded(w, h, r, lambda x, y: .92 - np.abs(x / w - .3) * 1.15), (x0, y0))
    ImageDraw.Draw(im).rectangle((x0, y0, x1, y1), outline=line)


def ball(im, cx, cy, rr, r, line=INK):
    s = int(rr * 2 + 3)
    f = shaded(s, s, r, lambda x, y: .95 - np.hypot(x - s * .36, y - s * .32) / s * 1.15)
    m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).ellipse((1, 1, s - 2, s - 2), fill=255)
    o = Image.new('L', (s, s), 0); ImageDraw.Draw(o).ellipse((0, 0, s - 1, s - 1), fill=255)
    X, Y = round(cx - s / 2), round(cy - s / 2)
    im.paste(Image.new('RGBA', (s, s), line), (X, Y), o); im.paste(f, (X, Y), m)


def sp(name, pack='western-fps-2d'):
    return M.clean(Image.open(glob.glob(os.path.join(SP, pack, '**', name + '.png'), recursive=True)[0]))


def bulbs(im, pts, on=0):
    for i, (x, y) in enumerate(pts):
        c = GOLD[4] if (i + on) % 2 else RED[4]
        im.paste(INK, (x - 1, y - 1, x + 3, y + 3)); im.paste(c, (x, y, x + 2, y + 2)); im.putpixel((x, y), (255, 255, 240, 255))


def tiles(im, t, x0, y0, x1, y1):
    for y in range(y0, y1, t.height):
        for x in range(x0, x1, t.width):
            im.alpha_composite(t.crop((0, 0, min(t.width, x1 - x), min(t.height, y1 - y))), (x, y))


def shade(im, x0, y0, x1, y1, a):
    im.alpha_composite(Image.new('RGBA', (x1 - x0, y1 - y0), (24, 8, 26, a)), (x0, y0))


CARPET = 'Structure/Floor/Floral Carpet B.png'


def carpet(w, h, cx=672, cy=0):
    """把 96×96 的花毯拆成九宮格，鋪成任意大小（w、h 是 32 的倍數）"""
    im = new(w, h)
    nx, ny = w // 32, h // 32
    for j in range(ny):
        for i in range(nx):
            a, b = 0 if i == 0 else 2 if i == nx - 1 else 1, 0 if j == 0 else 2 if j == ny - 1 else 1
            x, y = cx + 32 + a * 32, cy + b * 32
            im.paste(sheet(CARPET).crop((x, y, x + 32, y + 32)), (i * 32, j * 32))
    return im


def wall(im, w, h):
    """賭場的牆：深色壁紙、上面一排燈、下面鎏金護牆板"""
    pa = sheet('Structure/Walls/Panels A.png')
    tiles(im, sheet('Structure/Walls/Striped Wallpaper A.png').crop((192, 256, 288, 340)), 0, 0, w, h - 62)
    tiles(im, pa.crop((0, 0, 32, 64)), 0, h - 62, w, h)
    d = ImageDraw.Draw(im)
    for y, c in ((h - 64, GOLD[4]), (h - 63, GOLD[2])):
        d.line((0, y, w, y), fill=c)
    d.line((0, h - 65, w, h - 65), fill=INK)
    box(im, 0, 0, w - 1, 9, WOOD, .4)
    bulbs(im, [(x, 4) for x in range(6, w, 14)])


def drape(im, x0, y0, x1, y1, r=RED):
    """垂掛的布簾：一條一條的直皺褶"""
    w, h = x1 - x0, y1 - y0
    c = shaded(w, h, r, lambda x, y: .5 + .34 * np.sin(x * .62 + np.sin(y * .03) * .5) - y / h * .12)
    im.paste(c, (x0, y0))
    d = ImageDraw.Draw(im)
    d.line((x0, y0, x0, y1), fill=INK); d.line((x1, y0, x1, y1), fill=INK)
    box(im, x0, y1 - 5, x1, y1, GOLD, .55)


def icon(n):
    return Image.open(os.path.join(ROOT, 'assets', 'ui', n + '.png')).convert('RGBA')


# ─────────────── 大廳 ───────────────
def casino_hall():
    im = new(480, 270)
    im.paste(carpet(480, 160), (0, 118))
    wall(im, 480, 120)
    shade(im, 0, 120, 480, 126, 90); shade(im, 0, 126, 480, 131, 45)
    box(im, 188, 44, 292, 119, WOOD, .35)
    im.paste(INK, (193, 49, 288, 86))
    im.paste(shaded(94, 36, WOOD, lambda x, y: .12 + y / 36 * .12), (194, 50))
    for j in range(2):
        y = 67 + j * 18
        ImageDraw.Draw(im).rectangle((194, y, 287, y + 1), fill=WOOD[4])
        row = sp('wall').crop((229, 35, 315, 50))           # 酒瓶：Pixel-boy 的西部酒館
        row = row.transpose(Image.FLIP_LEFT_RIGHT) if j else row
        paste(im, row, 198, y - 15)
    box(im, 184, 88, 296, 95, WOOD, .62); box(im, 188, 95, 292, 119, WOOD, .42)
    for x in range(196, 284, 18):
        box(im, x, 99, x + 14, 114, WOOD, .52)
    for x in (174, 306):                                                      # 壁燈
        im.alpha_composite(glow(40, (255, 210, 120), 60), (x - 20, 14))
        cyl(im, x - 2, 38, x + 1, 46, GOLD); ball(im, x, 33, 5, ramp('d9952f f2b84b ffe08a fff0b8 fffbe6 ffffff'))
    drape(im, 0, 10, 14, 118); drape(im, 465, 10, 479, 118)
    return im


def glow(s, c, a):
    yy, xx = np.mgrid[0:s, 0:s]
    d = np.clip(1 - np.hypot(xx - s / 2, yy - s / 2) / (s / 2), 0, 1)
    o = np.zeros((s, s, 4), 'uint8'); o[..., :3] = c; o[..., 3] = (np.floor(d * 5) / 5 * a).astype('uint8')
    return Image.fromarray(o, 'RGBA')


def slots_sprite():
    im = new(150, 110)
    for k, r in enumerate((RED, ramp('1c1740 2c2766 433c94 6358bd 8d82de c3baff'), ramp('123a34 1a5a48 26805c 3da474 6fcb92 b4f0bc'))):
        x = 1 + k * 49
        im.alpha_composite(Image.new('RGBA', (48, 5), (20, 10, 26, 110)), (x, 105))
        cyl(im, x + 43, 34, x + 46, 58, STEEL); ball(im, x + 45, 31, 4, RED)      # 拉桿
        box(im, x, 16, x + 42, 107, r, .5, bev=2)
        d = ImageDraw.Draw(im)
        d.pieslice((x, 0, x + 42, 36), 180, 360, fill=INK); d.pieslice((x + 1, 1, x + 41, 35), 180, 360, fill=GOLD[3]); d.pieslice((x + 4, 4, x + 38, 34), 180, 360, fill=r[1])
        d.arc((x + 2, 2, x + 40, 34), 180, 270, fill=GOLD[5])
        paste(im, icon(['slot-seven', 'slot-star', 'slot-clover'][k]), x + 13, 4)
        box(im, x + 1, 19, x + 41, 24, GOLD, .55); bulbs(im, [(x + 5 + i * 8, 21) for i in range(5)], k)
        box(im, x + 3, 27, x + 39, 55, GOLD, .5)
        d.rectangle((x + 5, 29, x + 37, 53), fill=INK)
        for i in range(3):
            im.paste(shaded(9, 23, ramp('b8a68c d8c8a8 f0e4c8 fbf5e4 ffffff f4ead0'), lambda a, b: .75 - np.abs(b / 23 - .5) * 1.4), (x + 6 + i * 11, 30))
            s = icon(['slot-fish', 'slot-seven', 'slot-bell', 'slot-star', 'slot-clover'][(i * 2 + k) % 5]).resize((9, 9), Image.NEAREST)
            paste(im, s, x + 6 + i * 11, 37)
        d.line((x + 5, 41, x + 37, 41), fill=(0xea, 0x74, 0x58, 160))
        box(im, x + 3, 58, x + 39, 70, WOOD, .3)
        for i, c in enumerate((GOLD, FELT, NAVY)):
            box(im, x + 7 + i * 10, 61, x + 14 + i * 10, 67, c, .6)
        box(im, x + 5, 74, x + 37, 100, r, .36)
        box(im, x + 9, 80, x + 33, 94, GOLD, .45); d.rectangle((x + 11, 82, x + 31, 92), fill=INK)
        for i in range(4):
            ball(im, x + 14 + i * 5, 90 - (i % 2) * 2, 2, GOLD, GOLD[0])
        box(im, x - 0, 102, x + 42, 107, WOOD, .3)
    return im


def mask_paste(im, tex, poly_draw):
    m = Image.new('L', im.size, 0)
    poly_draw(ImageDraw.Draw(m))
    im.paste(tex, (0, 0), m)


def felt(w, h):
    rs = np.random.RandomState(3)
    n = rs.rand(h, w)
    return shaded(w, h, FELT, lambda x, y: .45 + (n - .5) * .10 - np.hypot(x / w - .45, y / h - .4) * .28, .3)


def small_card(im, x, y, suit, back=False):
    d = ImageDraw.Draw(im)
    d.rectangle((x + 1, y + 2, x + 12, y + 16), fill=(10, 40, 34, 120))
    d.rectangle((x, y, x + 11, y + 15), fill=INK); d.rectangle((x + 1, y + 1, x + 10, y + 14), fill='#fbf5e6'); d.line((x + 1, y + 14, x + 10, y + 14), fill='#cdbfa6')
    if back:
        d.rectangle((x + 2, y + 2, x + 9, y + 12), fill='#6d48bd'); d.rectangle((x + 4, y + 4, x + 7, y + 10), fill='#f2b84b')
    else:
        s = icon('suit-' + suit); s = s.crop(s.getbbox()).resize((7, 7), Image.NEAREST); paste(im, s, x + 3, y + 5)


def chips(im, x, y, n, r):
    for i in range(n):
        yy = y - i * 3
        d = ImageDraw.Draw(im)
        d.ellipse((x, yy, x + 12, yy + 7), fill=INK); d.ellipse((x + 1, yy, x + 11, yy + 5), fill=r[3]); d.ellipse((x + 4, yy + 1, x + 8, yy + 4), fill=r[5])
        for k in (1, 6, 10):
            im.putpixel((x + k, yy + (4 if k != 6 else 5)), (255, 250, 235, 255))


def bj_table_sprite():
    im = new(170, 100)
    dl = M.clean(Image.open(os.path.join(SP, 'ninja-adventure', 'characters', '13.png'))).crop((0, 0, 16, 16))
    im.alpha_composite(Image.new('RGBA', (150, 6), (20, 10, 26, 100)), (10, 93))
    im.alpha_composite(M.epx(dl).resize((48, 48), Image.NEAREST), (61, 0))
    d = ImageDraw.Draw(im)
    half = lambda x0, y0, x1, y1: (lambda q: (q.rectangle((x0, y0, x1, y0 + 10), fill=255), q.ellipse((x0, y0 - (y1 - y0) + 10, x1, y1), fill=255)))
    def slab(x0, y0, x1, y1, tex):
        m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m)
        q.pieslice((x0, y0 - (y1 - y0), x1, y1), 0, 180, fill=255)
        o = new(*im.size); o.paste(tex, (0, 0), m); im.alpha_composite(o)
    slab(4, 38, 166, 98, Image.new('RGBA', im.size, INK))
    slab(5, 38, 165, 97, shaded(170, 100, WOOD, lambda x, y: .42 - np.abs(x / 170 - .35) * .5))
    slab(4, 37, 166, 88, Image.new('RGBA', im.size, INK))
    slab(5, 37, 165, 87, shaded(170, 100, WOOD, lambda x, y: .78 - np.abs(x / 170 - .3) * .4))
    slab(12, 41, 158, 80, Image.new('RGBA', im.size, INK))
    slab(13, 41, 157, 79, felt(170, 100))
    box(im, 4, 36, 166, 42, WOOD, .7)
    d.arc((40, 12, 130, 72), 15, 165, fill=GOLD[3])
    for x, y, s in ((52, 50, 'H'), (66, 53, 'S')):
        small_card(im, x, y, s)
    small_card(im, 92, 46, 'S', True); small_card(im, 105, 46, 'D')
    chips(im, 126, 54, 4, RED); chips(im, 139, 50, 3, NAVY); chips(im, 30, 52, 3, GOLD)
    return im


def dice_table_sprite():
    im = new(130, 80)
    im.alpha_composite(Image.new('RGBA', (122, 5), (20, 10, 26, 100)), (4, 75))
    for x in (8, 112):
        cyl(im, x, 56, x + 9, 77, WOOD)
    box(im, 2, 50, 127, 66, WOOD, .36); box(im, 2, 6, 127, 58, WOOD, .7, bev=2)
    f = felt(112, 40); im.paste(INK, (8, 12, 122, 54)); im.paste(f, (9, 13))
    shade(im, 9, 13, 121, 16, 90)
    for x0, x1, r in ((14, 46, NAVY), (50, 80, GOLD), (84, 116, RED)):
        d = ImageDraw.Draw(im); d.rectangle((x0, 32, x1, 49), outline=r[4]); d.rectangle((x0 + 1, 33, x1 - 1, 48), fill=r[2] if r is not GOLD else FELT[3])
    cup = dice_cup().resize((29, 30), Image.NEAREST); paste(im, cup, 24, 0)
    di = sp('dice'); di = di.crop(di.getbbox()); di = di.resize((14, 14), Image.NEAREST)
    paste(im, di, 66, 15); paste(im, di, 84, 19)
    chips(im, 94, 38, 3, GOLD)
    return im


# ─────────────── 近景：拉霸機 ───────────────
def backdrop():
    """近景的背景：同一面牆，壓暗，兩側布簾"""
    im = new(480, 270)
    im.paste(carpet(480, 64), (0, 222))
    w = new(480, 224); wall(w, 480, 224)
    tiles(w, sheet('Structure/Walls/Striped Wallpaper A.png').crop((192, 268, 288, 332)), 0, 10, 480, 159)
    im.paste(w, (0, 0))
    shade(im, 0, 0, 480, 270, 110)
    drape(im, 0, 10, 60, 226); drape(im, 419, 10, 479, 226)
    return im


def slot_close():
    im = backdrop()
    im.alpha_composite(glow(360, (255, 170, 90), 60), (60, -50))
    box(im, 344, 96, 366, 142, STEEL, .45, bev=2)                            # 拉桿座
    box(im, 128, 14, 352, 269, RED, .5, bev=3)
    im.paste(shaded(14, 250, RED, lambda x, y: .75 - x / 14 * .3), (132, 18)); im.paste(shaded(10, 250, RED, lambda x, y: .28 - x / 10 * .2), (339, 18))
    box(im, 146, 12, 334, 66, GOLD, .55, bev=3)                              # 招牌
    box(im, 158, 20, 322, 58, NAVY, .22)
    bulbs(im, [(152 + i * 11, 15) for i in range(17)] + [(152 + i * 11, 61) for i in range(17)] + [(150, y) for y in (26, 37, 48)] + [(328, y) for y in (26, 37, 48)])
    box(im, 152, 70, 332, 158, GOLD, .5, bev=3); box(im, 159, 76, 326, 153, NAVY, .12)
    for x in (212, 266):
        cyl(im, x + 1, 78, x + 6, 151, GOLD)
    for x, fl in ((153, 1), (327, -1)):                                       # 中獎線的箭頭
        d = ImageDraw.Draw(im); d.polygon([(x - 2 * (fl < 0), 109), (x + 6 * fl, 115), (x - 2 * (fl < 0), 121)], fill=RED[3], outline=INK)
    box(im, 148, 162, 336, 196, WOOD, .3, bev=2)
    for i, r in enumerate((GOLD, FELT, NAVY, RED)):
        box(im, 164 + i * 40, 169, 191 + i * 40, 188, INKR, .1); box(im, 165 + i * 40, 170, 190 + i * 40, 186, r, .66, bev=2)
    box(im, 152, 202, 332, 262, GOLD, .42, bev=2); box(im, 158, 208, 326, 254, INKR, .3)
    box(im, 120, 262, 360, 270, WOOD, .4)
    return im


INKR = ramp('140c18 1d1222 2a1722 3a2430 4c3240 604454')


def lever(down=False):
    im = new(30, 110)
    if down:
        cyl(im, 12, 78, 18, 98, STEEL); ball(im, 15, 98, 10, RED)
    else:
        cyl(im, 12, 14, 18, 100, STEEL); ball(im, 15, 13, 12, RED)
    box(im, 7, 74 if down else 88, 23, 88 if down else 104, STEEL, .4)
    return im


# ─────────────── 近景：21 點 ───────────────
def bj_close():
    im = backdrop()
    im.alpha_composite(glow(240, (255, 200, 120), 70), (120, -60))
    f = Image.open(os.path.join(ROOT, 'assets', 'superpowers', 'face-dealer.png'))
    im.alpha_composite(f.resize((76, 76), Image.NEAREST), (202, 30))
    im.paste(felt(480, 166), (0, 104))
    box(im, 0, 98, 479, 112, WOOD, .62, bev=2); shade(im, 0, 112, 480, 118, 100)
    d = ImageDraw.Draw(im)
    for k, c in ((0, GOLD[1]), (1, GOLD[3])):
        d.arc((58, 166 - k, 422, 336 - k), 180, 360, fill=c); d.arc((64, 171 - k, 416, 331 - k), 180, 360, fill=c)
    box(im, 34, 112, 84, 142, RED, .4, bev=2); box(im, 40, 118, 78, 136, INKR, .2)       # 發牌盒
    for i in range(5):
        d.rectangle((44 + i * 2, 116 - i, 74, 120 - i), fill='#fbf5e6', outline=INK)
    box(im, 376, 116, 462, 142, WOOD, .45, bev=2)                                         # 籌碼盤
    for i, r in enumerate((RED, GOLD, NAVY, FELT, RED, GOLD)):
        chips(im, 380 + i * 13, 128, 5, r)
    box(im, 0, 262, 479, 270, WOOD, .6)
    return im


def bj_tall():
    """手機直拿：荷官坐左邊、對話在右邊，牌桌往下拉長"""
    im = new(270, 310)
    w = new(480, 224); wall(w, 480, 224); tiles(w, sheet('Structure/Walls/Striped Wallpaper A.png').crop((192, 268, 288, 332)), 0, 10, 480, 224)
    im.paste(w.crop((0, 0, 270, 120)), (0, 0)); shade(im, 0, 0, 270, 120, 110)
    im.alpha_composite(glow(200, (255, 200, 120), 70), (-42, -40))
    f = Image.open(os.path.join(ROOT, 'assets', 'superpowers', 'face-dealer.png')); im.alpha_composite(f.resize((76, 76), Image.NEAREST), (16, 26))
    im.paste(felt(270, 210), (0, 100)); box(im, 0, 94, 269, 108, WOOD, .62, bev=2); shade(im, 0, 108, 270, 114, 100)
    d = ImageDraw.Draw(im)
    for k, c in ((0, GOLD[1]), (1, GOLD[3])):
        d.arc((-30, 186 - k, 300, 330 - k), 180, 360, fill=c)
    box(im, 0, 303, 269, 309, WOOD, .6)
    return im


def dice_tall():
    im = new(270, 310)
    im.paste(shaded(270, 310, WOOD, lambda x, y: .58 + .10 * np.sin(y * .7 + np.sin(x * .03) * 1.6) - y / 310 * .12), (0, 0)); ImageDraw.Draw(im).rectangle((0, 0, 269, 309), outline=INK)
    box(im, 8, 8, 261, 301, INKR, .2); im.paste(felt(250, 290), (10, 10)); shade(im, 10, 10, 260, 18, 100); shade(im, 10, 10, 15, 300, 60)
    d = ImageDraw.Draw(im)
    for r in (0, 4): d.ellipse((63 - r, 32 - r, 207 + r, 134 + r), outline=GOLD[2 + r // 4])
    for x, r in ((18, NAVY), (98, GOLD), (178, RED)):
        im.paste(shaded(74, 84, r, lambda a, b: .30 - b / 84 * .08 if r is not GOLD else .22 - b / 84 * .06), (x, 168))
        d.rectangle((x, 168, x + 73, 251), outline=INK); d.rectangle((x + 1, 169, x + 72, 250), outline=GOLD[3]); d.rectangle((x + 4, 172, x + 69, 247), outline=GOLD[1])
    return im


def hall_tall():
    im = new(270, 400)
    im.paste(carpet(288, 288).crop((9, 0, 279, 288)), (0, 118)); im.paste(carpet(288, 288).crop((9, 0, 279, 282)), (0, 118))
    w = new(480, 120); wall(w, 480, 120); im.paste(w.crop((0, 0, 270, 120)), (0, 0))
    shade(im, 0, 120, 270, 126, 90); shade(im, 0, 126, 270, 131, 45)
    drape(im, 0, 10, 8, 118); drape(im, 261, 10, 269, 118)
    return im


def mirror():
    """成就小屋的穿衣鏡：點了打開背包的換裝頁"""
    im = new(36, 76)
    box(im, 4, 2, 31, 68, WOOD, .55, bev=2); box(im, 0, 66, 35, 73, WOOD, .45); box(im, 11, 0, 24, 5, GOLD, .6)
    im.paste(shaded(20, 56, ramp('5a8aa0 7fb0c0 a4d0da c4e6ea def4f4 ffffff'), lambda x, y: .78 - y / 56 * .4 - x / 20 * .1), (8, 8)); d = ImageDraw.Draw(im)
    d.rectangle((7, 7, 28, 64), outline=INK)
    for k in (0, 1, 5): d.line((11 + k, 26, 24 + min(k, 3), 12 + k), fill=(255, 255, 255, 255))
    return im


# ─────────────── 近景：骰子 ───────────────
def dice_close():
    im = new(480, 270)
    im.paste(shaded(480, 270, WOOD, lambda x, y: .55 + .12 * np.sin(y * .9 + np.sin(x * .02) * 2) - y / 270 * .15), (0, 0))
    box(im, 0, 0, 479, 269, WOOD, .6, bev=3)
    im.paste(shaded(476, 266, WOOD, lambda x, y: .58 + .10 * np.sin(y * .7 + np.sin(x * .03) * 1.6) - y / 270 * .12), (2, 2))
    box(im, 16, 16, 463, 253, INKR, .2); im.paste(felt(444, 234), (18, 18)); shade(im, 18, 18, 462, 26, 100); shade(im, 18, 18, 24, 252, 60)
    d = ImageDraw.Draw(im)
    for r in (0, 4):
        d.ellipse((168 - r, 44 - r, 312 + r, 146 + r), outline=GOLD[2 + r // 4])
    for (x, y, w, h), r in (((40, 168, 130, 78), NAVY), ((190, 168, 100, 78), GOLD), ((310, 168, 130, 78), RED)):
        im.paste(shaded(w, h, r, lambda a, b: .30 - b / h * .08 if r is not GOLD else .22 - b / h * .06), (x, y))
        d.rectangle((x, y, x + w - 1, y + h - 1), outline=INK); d.rectangle((x + 1, y + 1, x + w - 2, y + h - 2), outline=GOLD[3]); d.rectangle((x + 4, y + 4, x + w - 5, y + h - 5), outline=GOLD[1])
        for cx in (x + 3, x + w - 6):
            for cy in (y + 3, y + h - 6):
                d.rectangle((cx, cy, cx + 2, cy + 2), fill=GOLD[4])
    for x, y in ((8, 8), (470, 8), (8, 260), (470, 260)):
        ball(im, x, y, 4, GOLD)
    return im


def dice_cup():
    im = new(96, 100)
    m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m)
    q.polygon([(24, 12), (72, 12), (90, 88), (6, 88)], fill=255); q.ellipse((6, 78, 90, 99), fill=255); q.ellipse((24, 4, 72, 20), fill=255)
    o = m.copy(); a = np.array(m) > 0
    im.paste(shaded(96, 100, LEATHER, lambda x, y: .86 - np.abs(x / 96 - .32) * 1.2 + .05 * np.sin(y * .8)), (0, 0), m)
    top = Image.new('L', im.size, 0); ImageDraw.Draw(top).ellipse((26, 5, 70, 19), fill=255)
    im.paste(shaded(96, 100, LEATHER, lambda x, y: .9 - x / 96 * .3), (0, 0), top)
    d = ImageDraw.Draw(im)
    for y, k in ((28, 27), (76, 41)):                                                     # 兩圈金邊與縫線
        d.arc((48 - k, y - 7, 48 + k, y + 7), 0, 180, fill=INK); d.arc((48 - k, y - 6, 48 + k, y + 8), 0, 180, fill=GOLD[3]); d.arc((48 - k, y - 5, 48 + k, y + 9), 0, 180, fill=GOLD[1])
    rim = a & ~M.ndi.binary_erosion(a)
    arr = np.array(im); arr[rim] = INK
    return Image.fromarray(arr, 'RGBA')


# ─────────────── 轉盤 ───────────────
MULTS = [0, 2, 0, 1, 0, 3, 0, .5, 0, 5, 0, 0]
SEG = [RED, ramp('8a7458 b8a07c dcc8a0 f3e2bd fff3d6 ffffff'), ramp('16405c 21608a 3385b4 55a9d2 8ccdea c8ecfa'), 1, ramp('1d4a2c 2c6b38 45904a 68b460 9cd884 d4f4b4'), 1, ramp('3c2870 57409a 7a62c0 a18ae0 c8b6f6 ece2ff'), 1, GOLD, 1, ramp('6e2850 9a3e70 c96294 ec8eb4 ffbcd2 ffe4ee'), 1]
SEG = [SEG[1] if s == 1 else s for s in SEG]
GLYPH = {'0': '01110 11011 11011 11011 11011 11011 01110', '1': '00110 01110 00110 00110 00110 00110 01111', '2': '11110 00011 00011 01110 11000 11000 11111', '3': '11110 00011 00011 01110 00011 00011 11110',
         '5': '11111 11000 11110 00011 00011 00011 11110', 'x': '00000 00000 11011 01110 00100 01110 11011', '.': '00000 00000 00000 00000 00000 01100 01100'}


def disc(S, labels=True):
    im = new(S, S)
    c = S / 2 - .5
    R0 = S / 2 - 4
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    d = np.hypot(xx - c, yy - c)
    a = (np.degrees(np.arctan2(yy - c, xx - c)) + 105) % 360
    rim = max(4, S * .05)
    out = np.zeros((S, S, 4), 'uint8')
    bay = BAYER[yy.astype(int) % 4, xx.astype(int) % 4] - .5
    for i in range(12):
        m = (d < R0 - rim) & ((a // 30).astype(int) % 12 == i)
        v = .62 - (d / R0 - .5) * .22 - np.abs((a % 30) - 15) / 15 * .10
        pal = np.array(SEG[i], 'uint8')
        out[m] = pal[np.clip(v * 6 + bay * .5, 0, 5).astype(int)][m]
    edge = (d < R0 - rim) & (np.minimum(a % 30, 30 - a % 30) * np.pi / 180 * d < .9)
    out[edge] = GOLD[2]
    m = (d >= R0 - rim) & (d <= R0)
    v = .55 - (d - (R0 - rim / 2)) / rim * .5 + (-(yy - c) - (xx - c)) / S * .35
    out[m] = np.array(GOLD, 'uint8')[np.clip(v * 6 + bay * .4, 0, 5).astype(int)][m]
    out[(np.abs(d - R0) < .8) | (np.abs(d - R0 + rim) < .7)] = INK
    out[(d > R0) & (d < R0 + 1.2)] = INK
    im = Image.fromarray(out, 'RGBA')
    n = 24 if S > 150 else 12
    bulbs(im, [(round(c - .5 + math.cos(i * 2 * math.pi / n) * (R0 - rim / 2)), round(c - .5 + math.sin(i * 2 * math.pi / n) * (R0 - rim / 2))) for i in range(n)])
    if labels:
        for i, m_ in enumerate(MULTS):
            s = '0' if not m_ else 'x' + {.5: '.5', 1: '1', 2: '2', 3: '3', 5: '5'}[m_]
            t = new(len(s) * 6 * 2 + 2, 18)
            for k, chh in enumerate(s):
                for y, row in enumerate(GLYPH[chh].split()):
                    for x, b in enumerate(row):
                        if b == '1':
                            t.paste((255, 250, 235, 255), (1 + k * 12 + x * 2, 2 + y * 2, 3 + k * 12 + x * 2, 4 + y * 2))
            ar = np.array(t); op = ar[..., 3] > 0; ar[M.ndi.binary_dilation(op, iterations=1) & ~op] = INK; t = Image.fromarray(ar, 'RGBA')
            an = math.radians(i * 30 - 90)
            paste(im, t, c + math.cos(an) * S * .345 - t.width / 2, c + math.sin(an) * S * .345 - t.height / 2)
    ball(im, c + .5, c + .5, S * .085, GOLD); ball(im, c + .5, c + .5, S * .045, RED)
    return im


def wheel_sprite():
    im = new(96, 120)
    im.alpha_composite(Image.new('RGBA', (62, 5), (20, 10, 26, 100)), (18, 114))
    cyl(im, 43, 80, 53, 110, WOOD); box(im, 24, 107, 72, 117, WOOD, .55, bev=2)
    paste(im, disc(94, False), 1, 2)
    d = ImageDraw.Draw(im); d.polygon([(42, 0), (54, 0), (48, 11)], fill=RED[3], outline=INK)
    return im


def wheel_close():
    im = backdrop()
    im.alpha_composite(glow(340, (255, 200, 110), 80), (70, -46))
    cyl(im, 226, 150, 254, 262, WOOD); box(im, 176, 246, 304, 270, WOOD, .5, bev=2)
    return im


def wheel_pointer():
    im = new(30, 34)
    d = ImageDraw.Draw(im)
    d.polygon([(3, 3), (27, 3), (15, 32)], fill=INK); d.polygon([(5, 4), (25, 4), (15, 28)], fill=RED[2]); d.polygon([(5, 4), (15, 4), (15, 28)], fill=RED[4])
    box(im, 1, 0, 28, 7, GOLD, .6)
    return im


# ─────────────── 成就小屋 ───────────────
def hut_room(tall=False):
    W, H, fl = (270, 480, 424) if tall else (480, 270, 212)
    im = new(W, H)
    tiles(im, sheet('Structure/Walls/Floral Wallpaper B.png').crop((96, 264, 192, 328)), 0, 0, W, fl - 26)
    tiles(im, sheet('Structure/Walls/Half-Wall Paneling A.png').crop((0, 64, 96, 96)), 0, fl - 30, W, fl)
    tiles(im, sheet('Structure/Floor/Wood Floor A.png').crop((32, 0, 64, 96)), 0, fl, W, H)
    box(im, 0, 0, W - 1, 6, WOOD, .3); shade(im, 0, fl, W, fl + 5, 90)
    shade(im, 0, 0, W, H, 26)
    if not tall:
        rug = carpet(96, 32 * 2, 224 * 3, 256).resize((96, 46), Image.NEAREST); paste(im, rug, 192, 224)
    cases = [((14, 30, 256, 216), [76, 122, 168, 210]), ((14, 246, 256, 424), [290, 334, 378, 418])] if tall else [((18, 26, 206, 252), [80, 132, 184, 236]), ((274, 26, 462, 252), [80, 132, 184, 236])]
    for (x0, y0, x1, y1), sh in cases:
        im.alpha_composite(Image.new('RGBA', (x1 - x0 + 10, 7), (24, 8, 26, 100)), (x0 - 2, y1 - 1))
        box(im, x0, y0, x1, y1, WOOD, .42, bev=2)
        im.paste(shaded(x1 - x0 - 15, y1 - y0 - 12, WOOD, lambda x, y: .13 + .04 * np.sin(x * .8)), (x0 + 8, y0 + 8))
        prev = y0 + 8
        for s in sh:
            shade(im, x0 + 8, prev, x1 - 7, prev + 6, 130)
            box(im, x0 + 6, s, x1 - 6, s + 6, WOOD, .66)
            prev = s + 7
        for x in (x0, x1 - 7):
            cyl(im, x, y0 + 4, x + 7, y1, WOOD)
        box(im, x0 - 3, y0 - 4, x1 + 3, y0 + 5, WOOD, .66, bev=2); box(im, x0 - 3, y1 - 8, x1 + 3, y1, WOOD, .5, bev=2)
        cx = (x0 + x1) // 2
        box(im, cx - 27, y0 - 14, cx + 27, y0, GOLD, .6)
        im.paste((0xf3, 0xe2, 0xbd, 255), (cx - 24, y0 - 12, cx + 25, y0 - 2))
    if not tall:
        wn = sheet('Structure/Windows/Ornamental Windows A.png'); wn = wn.crop((32, 0, 64, 96)); wn = wn.crop(wn.getbbox())
        im.alpha_composite(glow(120, (255, 240, 190), 60), (180, 8)); paste(im, wn, 224, 24); paste(im, wn, 252 - 60 + 14, 24) if False else None
    tx, ty = (135, 438) if tall else (240, 186)
    cyl(im, tx - 3, ty + 6, tx + 3, min(H - 6, ty + 38), WOOD); ImageDraw.Draw(im).ellipse((tx - 25, ty + 2, tx + 25, ty + 16), fill=INK)
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((tx - 24, ty + 3, tx + 24, ty + 14), fill=255); im.paste(shaded(W, H, WOOD, lambda x, y: .7 - (x - tx) / 48 * .3), (0, 0), m)
    bk = M.clean(Image.open(os.path.join(SP, 'rpg-battle-system', 'item', '62.png'))) if os.path.exists(os.path.join(SP, 'rpg-battle-system', 'item', '62.png')) else None
    if bk is not None:
        bk = bk.crop(bk.getbbox()); bk = bk.resize((32, round(32 * bk.height / bk.width)), Image.NEAREST); paste(im, bk, tx - 16, ty + 9 - bk.height + 2)
    return im


def scene_tree():
    """許願樹畫面的背景：Pixel-boy 的天空＋LPC 的樹林和草地"""
    im = new(640, 400)
    sky = Image.open(glob.glob(os.path.join(SP, 'western-fps-2d', '**', 'sky-background.png'), recursive=True)[0]).convert('RGBA')
    im.paste(sky, (0, 0)); im.paste(sky.transpose(Image.FLIP_LEFT_RIGHT), (320, 0))
    for y in range(240, 400, 32):
        for x in range(0, 640, 32):
            im.paste(L.GRASS_FILL[int(rnd('st', x, y) * 7)], (x, y))
    for i in range(34):
        k = rnd('sk', i)
        paste(im, L.TREE['tree1' if k < .4 else 'tree2' if k < .6 else 'dark1' if k < .85 else 'pine'], (i * 61) % 700 - 50, 118 + rnd('sy', i) * 26 + (i % 3) * 8)
    for i in range(70):
        x, y = rnd('gx', i) * 640, 262 + rnd('gy', i) * 130
        c = int(rnd('gc', i) * 5)
        paste(im, L.cut(L.FL, [2, 5, 3, 1, 0][c], 3 + i % 2) if i % 3 else L.cut(L.FL, 9, 3), x, y)
    return im


def tree_window():
    """許願樹木框裡的遠景：大片天空、淡淡的遠方樹林、一小塊草地（顏色淡，前面的葉子才看得清楚）"""
    im = scene_tree()
    far = im.crop((0, 110, 640, 270)).resize((450, 112), Image.NEAREST)
    out = new(450, 270)
    sky = im.crop((95, 0, 545, 118)); out.paste(sky.resize((450, 200), Image.NEAREST), (0, 0))
    k = 34
    for i in range(k):
        t = L.TREE['tree1' if rnd('fw', i) < .6 else 'dark1'].crop((0, 8, 96, 100)).resize((48, 46), Image.NEAREST)
        paste(out, t, (i * 37) % 480 - 24, 178 + rnd('fy', i) * 14)
    haze = Image.new('RGBA', (450, 270), (190, 226, 240, 130)); out.alpha_composite(haze)
    for y in range(222, 270, 32):
        for x in range(0, 450, 32):
            out.paste(L.GRASS_FILL[int(rnd('tw', x, y) * 7)].crop((0, 0, min(32, 450 - x), min(32, 270 - y))), (x, y))
    for i in range(26):
        paste(out, L.cut(L.FL, int(rnd('tf', i) * 10), 3 + i % 2), rnd('tx', i) * 440, 218 + rnd('ty2', i) * 34)
    return out


def main():
    for n, im in {'casino-hall': casino_hall(), 'slots': slots_sprite(), 'bj-table': bj_table_sprite(), 'dice-table': dice_table_sprite(), 'wheel': wheel_sprite(), 'slot-close': slot_close(), 'lever-up': lever(), 'lever-down': lever(True),
                  'bj-close': bj_close(), 'dice-close': dice_close(), 'dice-cup': dice_cup(), 'wheel-close': wheel_close(), 'wheel-disc': disc(220), 'wheel-pointer': wheel_pointer(), 'hut-room': hut_room(), 'hut-room-tall': hut_room(True), 'casino-hall-tall': hall_tall(), 'bj-close-tall': bj_tall(), 'dice-close-tall': dice_tall(), 'mirror': mirror()}.items():
        im.save(os.path.join(ROOT, 'assets', 'rooms', n + '.png'))
    L.save(scene_tree(), 'scene-tree.png')
    L.save(tree_window(), 'tree-window.png')


if __name__ == '__main__':
    for n, k in (('S', 1), ('H', 2), ('D', 3), ('C', 4)):
        s = Image.open(glob.glob(os.path.join(SP, 'western-fps-2d', '**', f'icon-{k}.png'), recursive=True)[0]).convert('RGBA')
        s = s.crop(s.getbbox()); o = new(14, 14); paste(o, s, (14 - s.width) // 2, (14 - s.height) // 2); o.save(os.path.join(ROOT, 'assets', 'ui', f'suit-{n}.png'))
    main()

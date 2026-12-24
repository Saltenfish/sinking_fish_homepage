#!/usr/bin/env python3
"""南邊（營地、音符花園、沙灘、海）的物件、動物、海鮮、蘑菇和料理。

用法：  LPC_DIR=… SUPERPOWERS_DIR=… python3 tools/make_south.py        （來源與授權見 assets/lpc/CREDITS.md）
輸出：  assets/south/*.png、assets/items/*.png、assets/fish/*.png
・營火、鍋子、寶箱、蘑菇、海鮮、料理是 LPC Revised 的圖；棧橋、陽傘、石碑、音符石、瓶子、貓、鴨子是照同樣的明暗和外框畫的
"""
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_open_temple as P  # noqa: E402
R = P.R
new, paste, sheet, rnd, ramp, box, cyl, shaded, outline, blob = P.new, P.paste, P.sheet, P.rnd, P.ramp, P.box, P.cyl, P.shaded, P.outline, P.blob
ROOT, INK, WOOD, GOLD, RED, STONE, GEM, T = P.ROOT, P.INK, P.WOOD, P.GOLD, P.RED, P.STONE, P.GEM, 32
OUT = os.path.join(ROOT, 'assets', 'south')
ITEMS, FISH = os.path.join(ROOT, 'assets', 'items'), os.path.join(ROOT, 'assets', 'fish')
os.makedirs(OUT, exist_ok=True)
shadow = P.ground_shadow


def save(im, name, d=OUT):
    im.save(os.path.join(d, name + '.png'))


def dock():
    """2.5×5.5 格：從沙灘伸到海上的棧橋"""
    im = new(80, 176); d = ImageDraw.Draw(im)
    im.alpha_composite(Image.new('RGBA', (66, 130), (12, 40, 60, 95)), (11, 46))
    for y in (52, 100, 148):                                   # 水裡的樁
        for x in (5, 67): cyl(im, x, y, x + 8, y + 26, WOOD)
    for i in range(20):
        y = 4 + i * 8; v = .56 + (rnd('dk', i) - .5) * .18
        x0, x1 = 8 + int(rnd('dl', i) * 3), 71 - int(rnd('dr', i) * 3)
        im.paste(shaded(x1 - x0, 7, WOOD, lambda xx, yy: v + .07 - yy / 7 * .16 + .04 * np.sin(xx * .5 + i)), (x0, y))
        d.line((x0, y, x1 - 1, y), fill=WOOD[4]); d.line((x0, y + 7, x1 - 1, y + 7), fill=WOOD[0]); d.line((x0, y, x0, y + 6), fill=INK); d.line((x1, y, x1, y + 6), fill=INK)
        for x in (x0 + 4, x1 - 5): d.point((x, y + 3), fill=WOOD[1])
    d.rectangle((9, 164, 70, 169), fill=WOOD[1]); d.line((9, 169, 70, 169), fill=INK)
    for y in (20, 84, 148):                                    # 上面的繫船柱
        for x in (3, 67):
            cyl(im, x, y - 14, x + 9, y + 8, WOOD); box(im, x - 1, y - 17, x + 10, y - 12, WOOD, .75)
            d.line((x, y - 4, x + 9, y - 4), fill='#efe0b8'); d.line((x, y - 3, x + 9, y - 3), fill='#b59a68')
    return im


def sea_sign():
    """棧橋尾端：釣竿靠在水桶旁"""
    im = new(32, 48)
    shadow(im, 17, 44, 10, 3)
    b = sheet('Objects/Small Items/Buckets.png').crop((0, 32, 32, 64)); b = b.crop(b.getbbox()); d = ImageDraw.Draw(im)
    for i in range(34):
        x, y = 22 - i * .32, 44 - i * 1.22
        d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=INK)
    for i in range(34):
        x, y = 22 - i * .32, 44 - i * 1.22
        d.point((x, y), fill=WOOD[4]); d.point((x + 1, y), fill=WOOD[2])
    d.line((11, 4, 5, 24), fill=(255, 255, 255, 190)); d.rectangle((4, 24, 6, 27), fill=RED[3], outline=INK)
    paste(im, b, 12, 46 - b.height)
    return im


def fire():
    s = sheet('Objects/Small Items/Fire, Camp.png'); im = new(48 * 4, 48)
    for n in range(4):
        f = new(48, 48); shadow(f, 24, 38, 17, 6, 80)
        for i in range(11):                                     # 圍一圈石頭
            a = i / 11 * math.tau; x, y = 24 + math.cos(a) * 17, 36 + math.sin(a) * 7
            if math.sin(a) < .15: P.ball(f, x, y, 4.2, STONE)
        paste(f, s.crop((n * 32, 32, n * 32 + 32, 64)), 8, 8)
        for i in range(11):
            a = i / 11 * math.tau; x, y = 24 + math.cos(a) * 17, 36 + math.sin(a) * 7
            if math.sin(a) >= .15: P.ball(f, x, y, 4.2, STONE)
        im.paste(f, (n * 48, 0))
    return im


def cook():
    s = sheet('Objects/Furniture/Cauldron.png'); im = new(48 * 4, 56)
    for n in range(4):
        f = new(48, 56); shadow(f, 24, 48, 16, 6, 80)
        paste(f, s.crop((0, 32 + n * 32, 32, 64 + n * 32)), 8, 20)
        d = ImageDraw.Draw(f)
        for k in range(3):                                      # 冒煙
            t = (n / 4 + k / 3) % 1; x, y, r_ = 24 + math.sin(t * 6 + k * 2) * 4, 22 - t * 18, 2 + t * 2
            d.ellipse((x - r_, y - r_, x + r_, y + r_), fill=(255, 250, 235, int(150 * (1 - t))))
        im.paste(f, (n * 48, 0))
    return im


def parasol():
    im = new(96, 96); d = ImageDraw.Draw(im)
    o = new(96, 96); ImageDraw.Draw(o).ellipse((14, 66, 90, 92), fill=(70, 40, 30, 75)); im.alpha_composite(o)
    box(im, 52, 62, 86, 90, ramp('27486a 3a6a94 5490ba 7cb4d6 a8d6ea dff2fa'), .6)          # 海灘巾
    for x in range(56, 84, 8): d.rectangle((x, 64, x + 3, 88), fill='#f6efe0')
    d.line((52, 91, 86, 91), fill='#d8c8a0')
    cyl(im, 38, 34, 42, 86, WOOD)
    m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m); q.pieslice((4, 6, 76, 74), 180, 360, fill=255); q.ellipse((4, 32, 76, 50), fill=255)
    top = new(96, 96); px = top.load()
    for y in range(4, 52):
        for x in range(4, 78):
            if not m.getpixel((x, y)): continue
            k = (x - 40) / max(6, 36 * math.sqrt(max(.03, 1 - ((40 - min(y, 41)) / 35) ** 2)))
            seg = int((math.asin(max(-1, min(1, k))) / math.pi + .5) * 7)
            r = RED if seg % 2 == 0 else ramp('a08a80 c8b4a0 e4d4bc f6ecd8 fffaf0 ffffff')
            v = .78 - (x - 18) / 76 * .34 - max(0, y - 40) / 12 * .3
            px[x, y] = r[max(0, min(5, int(v * 6)))]
    im.alpha_composite(outline(top)); P.ball(im, 40, 6, 3, GOLD)
    return im


def tablet():
    """音符石碑：五個音的提示刻在上面"""
    im = new(32, 48); shadow(im, 17, 44, 13, 4)
    m = Image.new('L', im.size, 0); q = ImageDraw.Draw(m); q.pieslice((3, 4, 28, 28), 180, 360, fill=255); q.rectangle((3, 16, 28, 43), fill=255)
    f = new(32, 48); f.paste(shaded(32, 48, STONE, lambda x, y: .82 - x / 32 * .3 - y / 48 * .22), (0, 0), m); f = outline(f); im.alpha_composite(f)
    d = ImageDraw.Draw(im); d.rectangle((6, 38, 25, 42), fill=STONE[1])
    for x, y in ((9, 26), (15, 20)):
        d.ellipse((x - 2, y, x + 2, y + 3), fill=GEM[1]); d.line((x + 2, y - 8, x + 2, y + 1), fill=GEM[1]); d.line((x + 2, y - 8, x + 5, y - 6), fill=GEM[1])
    d.line((8, 33, 23, 33), fill=STONE[1]); d.line((10, 35, 20, 35), fill=STONE[1])
    P.leaves(im, [(5, 42, 6), (27, 38, 6)], 4)
    return im


NOTE = [ramp('7a2438 b04058 e06a78 f49aa0 ffc4c4 ffecec'), ramp('8a4a14 c07a24 eaa83c f8cc6a ffe6a4 fff8dc'), ramp('235a34 38884a 5cb464 8cd888 bcf0b0 ecffe4'), ramp('1f4a80 2f72b4 4c9cdc 84c4f4 b8e2ff ecf8ff'), ramp('46307c 6a4cb0 9270dc b89cf4 d8c6ff f6f0ff')]


def note(i, lit):
    im = new(32, 32); shadow(im, 17, 21, 14, 8, 80)
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((3, 11, 28, 27), fill=255); f = new(32, 32)
    f.paste(shaded(32, 32, STONE, lambda x, y: .5 - x / 32 * .25), (0, 0), m)
    m2 = Image.new('L', im.size, 0); ImageDraw.Draw(m2).ellipse((3, 7, 28, 23), fill=255)
    f.paste(shaded(32, 32, STONE, lambda x, y: .9 - x / 32 * .22 - y / 32 * .1), (0, 0), m2); im.alpha_composite(outline(f))
    d = ImageDraw.Draw(im); r = NOTE[i]
    d.ellipse((7, 10, 24, 20), fill=r[4] if lit else r[2], outline=r[5] if lit else r[1])
    d.ellipse((12, 15, 16, 18), fill=INK if lit else r[5]); d.line((16, 10, 16, 16), fill=INK if lit else r[5]); d.line((16, 10, 19, 12), fill=INK if lit else r[5])
    return im


def bottle():
    im = new(32, 32); shadow(im, 16, 24, 12, 4, 70)
    g = new(32, 32); d = ImageDraw.Draw(g)
    d.polygon([(4, 18), (7, 14), (19, 11), (23, 13), (24, 18), (20, 22), (8, 24), (5, 22)], fill=(120, 196, 178, 235)); d.polygon([(22, 12), (27, 10), (28, 14), (24, 17)], fill=(150, 216, 196, 235)); d.rectangle((27, 9, 30, 13), fill=WOOD[3])
    d.polygon([(9, 17), (18, 14), (19, 18), (10, 21)], fill='#fbf1d6'); d.line((10, 18, 17, 16), fill='#b98a5a'); d.line((8, 16, 18, 13), fill=(235, 255, 250, 255))
    im.alpha_composite(outline(g)); return im


def chest(opened):
    im = new(32, 48); shadow(im, 17, 42, 15, 4)
    s = sheet('Objects/Furniture/Chest.png')
    q = s.crop((64, 32, 96, 64)) if opened else s.crop((64, 0, 96, 32)); q = q.crop(q.getbbox()); paste(im, q, (32 - q.width) // 2, 44 - q.height)
    return im


# ── 動物：字元圖，. 透明；每種顏色一個字母，自動加外框 ──
def critter(rows, pal, w=16, h=14):
    im = new(w, h)
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c in pal: im.putpixel((x, y + h - len(rows)), tuple(int(pal[c][i:i + 2], 16) for i in (0, 2, 4)) + (255,))
    return im


CAT = {'a': 'f0a04c', 'b': 'c8702c', 'w': 'fff4e0', 'k': '2a1722', 'p': 'f29aa8', 'y': 'ffc67a'}
CAT_SIT = ['..a....a..', '.aba..aba.', '.aaaaaaaa.', '.abaabaaa.', '.akaaakaa.', '.awwpwwaa.', '..wwwwwa..', '..aaaaaa..', '.aywwyaab.', '.aywwyaaab', '.awwwwaaab', '.awwwwaabb', '.ww.ww.ab.']
CAT_WALK = [
    ['b..........a..a', 'b.........abaaba', 'bb........aaaaaa', '.b........akaaka', '.baaabaabaawwpww', '..aaabaabaaawww.', '..yaaaaaaaaaaa..', '..yyaaaaaaaaaa..', '..ab.aa..aa.ab..', '..b..a....a..b..', '..w..w....w..w..'],
    ['.b.........a..a', 'b.........abaaba', 'b.........aaaaaa', 'bb........akaaka', '.baaabaabaawwpww', '..aaabaabaaawww.', '..yaaaaaaaaaaa..', '..yyaaaaaaaaaa..', '...aab....aab...', '...ab......ab...', '...ww......ww...'],
]
CAT_NAP = ['...a..a.......', '..abaaba.aaa..', '..aaaaaaabaaa.', '..kkakkaabaaab', '..awpwaaaabaab', '.wwwwaaaaaaaab', '.wwbbbbbbbbbb.']
DUCK = {'y': 'f4e6c8', 'w': 'fffdf2', 'o': 'f08a34', 'k': '2a1722', 'd': 'd8bf94', 'g': 'c49a62'}
DUCK_ROWS = [
    ['.........www....', '........wwwww...', '........wwkww...', '........wwwwooo.', '........wwwwoo..', 'd......wwww.....', 'ww..wwwwwwww....', 'wwwwdddwwwwww...', '.wwwwwwddwwww...', '.ydwwwwwwwwwy...', '..yyyyyyyyyy....'],
    ['................', '.........www....', '........wwwww...', '........wwkwwoo.', '........wwwwooo.', '........wwww....', 'dw.wwwwwwwww....', 'wwwwwdddwwwww...', '.wwwwwwwddwww...', '.ydwwwwwwwwwy...', '..yyyyyyyyyy....']]
BABY = {'w': 'ffe07a', 'y': 'f2b84b', 'o': 'f08a34', 'k': '2a1722', 'd': 'e8a83c'}
BABY_ROWS = [['.....www..', '....wwkwo.', '....wwwwoo', 'w..wwwww..', 'wwwwdwww..', '.ywwwwwy..', '..yyyyy...'], ['..........', '.....www..', '....wwkwoo', 'w...wwwwo.', 'wwwwdwww..', '.ywwwwwy..', '..yyyyy...']]


def sheet2(frames, w, h, foot, water=False):
    """放大兩倍、加影子（水上的是水波），橫排"""
    im = new(w * len(frames), h)
    for n, (rows, pal, fw) in enumerate(frames):
        a = outline(critter(rows, pal, fw + 2, len(rows) + 2) if False else (lambda q: (paste(q, critter(rows, pal, fw, len(rows)), 1, 1), q)[1])(new(fw + 2, len(rows) + 2)))
        a = a.resize((a.width * 2, a.height * 2), Image.NEAREST); f = new(w, h); d = ImageDraw.Draw(f)
        if water:
            d.ellipse((w / 2 - a.width * .46, foot - 7, w / 2 + a.width * .46, foot + 3), fill=(20, 80, 104, 110)); d.arc((w / 2 - a.width * .5 - n * 2, foot - 7, w / 2 + a.width * .5 + n * 2, foot + 4), 15, 165, fill=(214, 243, 246, 220), width=2)
        else: d.ellipse((w / 2 - a.width * .42, foot - 5, w / 2 + a.width * .42, foot + 3), fill=(20, 26, 40, 90))
        paste(f, a, round(w / 2 - a.width / 2), foot - a.height + (0 if water else 2)); im.paste(f, (n * w, 0))
    return im


# ── 物品 ──
def fit(im, size=24, k=None):
    """去掉空白，放進 size×size；太大的先縮到剛好（最近鄰）"""
    im = im.crop(im.getbbox())
    if max(im.size) > size: q = size / max(im.size); im = im.resize((max(1, round(im.width * q)), max(1, round(im.height * q))), Image.NEAREST)
    o = new(size, size); paste(o, im, (size - im.width) // 2, (size - im.height) // 2); return o


def icons():
    sea, mush, meal = sheet('Objects/Small Items/Food/Seafood A.png'), sheet('Objects/Small Items/Food/Mushrooms.png'), sheet('Objects/Small Items/Food/Meals.png')
    c = lambda s, x, y, w=1, h=1: s.crop((x * 32, y * 32, (x + w) * 32, (y + h) * 32))
    F = {'fish_tai': c(sea, 3, 0), 'fish_squid': c(sea, 6, 0), 'fish_lobster': c(sea, 7, 0), 'fish_sword': c(sea, 4, 3, 2, 1)}
    for n, im in F.items():
        q = im.crop(im.getbbox()); save(fit(q, 24 if n != 'fish_sword' else 24), n, ITEMS)
        q = q.transpose(Image.FLIP_LEFT_RIGHT) if n != 'fish_lobster' else q
        o = new(max(36, q.width), max(18, q.height)); paste(o, q, (o.width - q.width) // 2, (o.height - q.height) // 2); save(o, n, FISH)
    # 月光水母：自己畫
    j = blob(lambda q: (q.pieslice((3, 1, 20, 20), 180, 360, fill=255), q.rectangle((3, 10, 20, 12), fill=255)), ramp('5a4ca0 7c78d0 a0b0f0 c4dcff e4f6ff ffffff'), lambda x, y: .95 - np.hypot(x - 9, y - 5) / 20); d = ImageDraw.Draw(j)
    for x, w in ((5, 0), (9, 1), (13, 0), (17, 1)):
        for y in range(13, 22): d.point((x + round(math.sin(y * .9 + x) * 1.2), y), fill='#c4dcff' if (y + w) % 3 else '#a0b0f0')
    for x, y in ((8, 7), (14, 6), (12, 9)): d.point((x, y), fill='#fff6b0')
    j = outline(j); save(j, 'fish_jelly', ITEMS); o = new(36, 24); paste(o, j, 6, 0); save(o, 'fish_jelly', FISH)
    save(fit(c(sea, 9, 0)), 'shell_scallop', ITEMS)
    st = blob(lambda q: P.star(q, 12, 13, 11, 255), ramp('8a3a24 b8562c e07c3c f4a45c ffcc8c ffeac8'), lambda x, y: .9 - np.hypot(x - 9, y - 9) / 22); d = ImageDraw.Draw(st)
    for i in range(5):
        for r in (2, 5, 7): d.point((12 + math.cos(-math.pi / 2 + i * math.tau / 5) * r, 13 + math.sin(-math.pi / 2 + i * math.tau / 5) * r), fill='#ffeac8')
    save(outline(st), 'shell_star', ITEMS)
    pe = new(24, 24); paste(pe, Image.open(os.path.join(ITEMS, 'shell.png')).transpose(Image.FLIP_TOP_BOTTOM), 0, 2); P.ball(pe, 12, 9, 5, ramp('8a84a8 b4aecc d8d4e8 f0eef8 ffffff ffffff')); save(pe, 'shell_pearl', ITEMS)
    for n, (x, y) in {'mush_brown': (6, 1), 'mush_gold': (1, 1), 'mush_morel': (8, 1)}.items(): save(fit(c(mush, x, y)), n, ITEMS)
    D = {'dish_fish': new(32, 32), 'dish_soup': c(meal, 3, 1), 'dish_salad': c(meal, 2, 2), 'dish_rice': c(meal, 1, 2), 'dish_sea': c(meal, 1, 0), 'dish_pie': c(meal, 6, 1)}
    g = D['dish_fish']; d = ImageDraw.Draw(g); d.ellipse((2, 10, 29, 25), fill='#f4efe6', outline=INK); d.ellipse((6, 12, 25, 22), fill='#d8d0cc')
    q = c(sea, 1, 0); q = q.crop(q.getbbox()); a = np.array(q).astype(float); lum = a[..., :3].mean(-1, keepdims=True) / 255
    a[..., :3] = np.clip(np.concatenate([110 + lum * 190, 50 + lum * 150, 20 + lum * 90], -1), 0, 255); paste(g, Image.fromarray(a.astype('uint8'), 'RGBA'), (32 - q.width) // 2, 8)
    for n, im in D.items(): save(fit(im, 28), n, ITEMS)


def pickups():
    """長在地上的蘑菇、躺在沙灘上的貝殼：三種樣子"""
    MU = sheet('Terrain/mushrooms.png')
    for i, (x, y) in enumerate(((4, 0), (0, 3), (3, 3))):
        im = new(32, 32); shadow(im, 17, 25, 9, 4, 80); q = MU.crop((x * 32, y * 32, x * 32 + 32, y * 32 + 32)); q = q.crop(q.getbbox()); paste(im, q, (32 - q.width) // 2, 28 - q.height); save(im, f'mushroom-{i}')
    for i, n in enumerate(('shell_scallop', 'shell_star', 'shell')):
        im = new(32, 32); shadow(im, 16, 23, 10, 4, 70); q = Image.open(os.path.join(ITEMS, n + '.png')).convert('RGBA'); q = q.crop(q.getbbox()).resize((18, 16), Image.NEAREST); paste(im, q, 7, 9); save(im, f'beach-{i}')
    im = new(32, 32); d = ImageDraw.Draw(im); d.ellipse((9, 18, 22, 24), fill=(60, 40, 30, 70)); save(im, 'picked')


def requests():
    """委託板：比公告欄多一個小屋頂，釘著三張有圖案的單子"""
    b = P.board(); im = new(64, 64); paste(im, b, 0, 64 - b.height); d = ImageDraw.Draw(im)
    top = 64 - b.height
    for k in range(9):
        d.line((4 + k * 1.2 if k < 3 else 4, top - 4 + k, 59 - k * 1.2 if k < 3 else 59, top - 4 + k), fill=RED[4 - k // 3])
    d.line((8, top - 5, 55, top - 5), fill=INK); d.line((3, top + 5, 60, top + 5), fill=INK); d.line((3, top - 1, 3, top + 5), fill=INK); d.line((60, top - 1, 60, top + 5), fill=INK)
    for x in range(8, 60, 8): d.line((x, top - 3, x, top + 4), fill=RED[1])
    P.star(d, 31.5, top, 5, GOLD[4], INK)
    return im


def main():
    save(dock(), 'dock'); save(sea_sign(), 'sea-rod'); save(fire(), 'fire'); save(cook(), 'cook'); save(parasol(), 'parasol'); save(tablet(), 'tablet'); save(bottle(), 'bottle'); save(requests(), 'requests')
    for i in range(5): save(note(i, False), f'note-{i}'); save(note(i, True), f'note-{i}-lit')
    save(chest(False), 'chest'); save(chest(True), 'chest-open')
    save(sheet2([(CAT_WALK[0], CAT, 16), (CAT_WALK[1], CAT, 16)], 48, 40, 34), 'cat-walk'); save(sheet2([(CAT_SIT, CAT, 10)], 48, 40, 34), 'cat-sit'); save(sheet2([(CAT_NAP, CAT, 14)], 48, 40, 34), 'cat-nap')
    save(sheet2([(DUCK_ROWS[0], DUCK, 16), (DUCK_ROWS[1], DUCK, 16)], 48, 40, 33, True), 'duck'); save(sheet2([(BABY_ROWS[0], BABY, 10), (BABY_ROWS[1], BABY, 10)], 32, 28, 23, True), 'duckling')
    icons(); pickups()
    print('assets/south', len(os.listdir(OUT)))


if __name__ == '__main__':
    main()

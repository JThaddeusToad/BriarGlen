#!/usr/bin/env python3
"""Generate the v0.10.0 session-two placeholder art.

    node tools/test/dump-layout.mjs > layout.json
    python3 tools/make_session_two_art.py layout.json <package-dir>

Everything is drawn from S2_LAYOUT in scripts/session-two.mjs, so the blocking maps
line up with the walls, notes and tokens the installer places. These are functional
placeholders: replace any file with final art of the same name and pixel size and
the scene geometry still holds.
"""
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SERIF_B = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SANS_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def font(path, size): return ImageFont.truetype(path, size)

LABEL_BG, LABEL_EDGE, LABEL_INK = (233, 220, 190), (92, 70, 40), (58, 42, 22)

def label(d, xy, text, size=44, anchor="mm"):
    f = font(SERIF_B, size)
    l, t, r, b = d.textbbox(xy, text, font=f, anchor=anchor)
    pad = size // 3
    d.rounded_rectangle([l - pad, t - pad, r + pad, b + pad], radius=8, fill=LABEL_BG, outline=LABEL_EDGE, width=4)
    d.text(xy, text, font=f, fill=LABEL_INK, anchor=anchor)

def compass(d, cx, cy, r=110):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(240, 232, 210), width=6)
    d.polygon([(cx, cy - r + 10), (cx + 26, cy), (cx, cy + r - 10), (cx - 26, cy)], fill=(240, 232, 210))
    d.polygon([(cx, cy - r + 10), (cx + 26, cy), (cx, cy)], fill=(120, 96, 60))
    d.text((cx, cy - r - 44), "N", font=font(SERIF_B, 60), fill=(240, 232, 210), anchor="mm")

def scalebar(d, x, y):
    # 100 px = 5 ft, so 1000 px = 50 ft
    for i in range(4):
        d.rectangle([x + i * 250, y, x + (i + 1) * 250, y + 26], fill=(240, 232, 210) if i % 2 == 0 else (70, 56, 36), outline=(240, 232, 210), width=3)
    f = font(SERIF_B, 40)
    for i, t in enumerate(["0", "25", "50 ft"]):
        d.text((x + i * 500, y + 62), t, font=f, fill=(240, 232, 210), anchor="mm")

def scatter(d, rng, n, box, avoid, rmin, rmax, colors, shape="ellipse"):
    x1, y1, x2, y2 = box
    placed = 0
    for _ in range(n * 6):
        if placed >= n: break
        r = rng.randint(rmin, rmax); x = rng.randint(x1, x2); y = rng.randint(y1, y2)
        if any(ax1 - r <= x <= ax2 + r and ay1 - r <= y <= ay2 + r for ax1, ay1, ax2, ay2 in avoid): continue
        c = rng.choice(colors)
        if shape == "ellipse": d.ellipse([x - r, y - int(r * .8), x + r, y + int(r * .8)], fill=c)
        else:
            d.ellipse([x - r, y - r, x + r, y + r], fill=c)
            d.ellipse([x - r // 2, y - r // 2 - r // 5, x + r // 3, y + r // 4], fill=tuple(min(255, v + 18) for v in c))
        placed += 1

def building(d, rect, roof, ridge_dark, horizontal=True):
    x1, y1, x2, y2 = rect
    d.rectangle([x1 + 22, y1 + 26, x2 + 22, y2 + 26], fill=(34, 44, 26))               # shadow
    d.rectangle(rect, fill=roof, outline=(40, 30, 20), width=10)
    if horizontal:
        my = (y1 + y2) // 2
        d.rectangle([x1 + 10, my, x2 - 10, y2 - 10], fill=ridge_dark)
        d.line([x1 + 10, my, x2 - 10, my], fill=(40, 30, 20), width=8)
        for x in range(x1 + 60, x2, 60): d.line([x, y1 + 12, x, y2 - 12], fill=(0, 0, 0, 40), width=2)
    else:
        mx = (x1 + x2) // 2
        d.rectangle([mx, y1 + 10, x2 - 10, y2 - 10], fill=ridge_dark)
        d.line([mx, y1 + 10, mx, y2 - 10], fill=(40, 30, 20), width=8)
        for y in range(y1 + 60, y2, 60): d.line([x1 + 12, y, x2 - 12, y], fill=(0, 0, 0, 40), width=2)

# --------------------------------------------------------------------------- maps
def map_northwick(L, out):
    rng = random.Random(41)
    im = Image.new("RGB", (4000, 3000), (92, 122, 68)); d = ImageDraw.Draw(im, "RGBA")
    rects = [tuple(b["rect"]) for b in L["buildings"]]
    road = tuple(L["road"]); sq = tuple(L["square"])
    scatter(d, rng, 420, (0, 0, 4000, 3000), [], 60, 190, [(86, 116, 63), (99, 130, 73), (82, 110, 60)])
    # lanes from each door to the road / square
    dirt, dirt_edge = (186, 153, 108), (150, 120, 82)
    for b in L["buildings"]:
        x, y = b["door"]
        tx = sq[0] if x < sq[0] else (sq[2] if x > sq[2] else x)
        if sq[1] <= y <= sq[3]: target = (tx, y)
        else: target = (road[0] if x < road[0] else road[2], y)
        d.line([(x, y + 50), (target[0], target[1] + 50)], fill=dirt_edge, width=170)
        d.line([(x, y + 50), (target[0], target[1] + 50)], fill=dirt, width=140)
    d.rectangle([road[0] - 16, 0, road[2] + 16, 3000], fill=dirt_edge); d.rectangle(road, fill=dirt)
    for y in range(40, 3000, 130):
        d.line([road[0] + 40, y, road[0] + 40, y + 60], fill=(165, 134, 92), width=8)
        d.line([road[2] - 40, y + 50, road[2] - 40, y + 110], fill=(165, 134, 92), width=8)
    # market square
    d.rectangle([sq[0] - 14, sq[1] - 14, sq[2] + 14, sq[3] + 14], fill=(120, 112, 98)); d.rectangle(sq, fill=(170, 162, 146))
    for x in range(sq[0], sq[2], 100): d.line([x, sq[1], x, sq[3]], fill=(152, 144, 128), width=3)
    for y in range(sq[1], sq[3], 100): d.line([sq[0], y, sq[2], y], fill=(152, 144, 128), width=3)
    cx, cy = (sq[0] + sq[2]) // 2 - 250, (sq[1] + sq[3]) // 2                          # well, off the road line
    d.ellipse([cx - 85, cy - 85, cx + 85, cy + 85], fill=(96, 90, 80)); d.ellipse([cx - 55, cy - 55, cx + 55, cy + 55], fill=(52, 84, 104))
    for i, (sx, sy, c) in enumerate([(2200, 1330, (176, 62, 52)), (2330, 1330, (58, 98, 150)), (2200, 1690, (212, 172, 72)), (2330, 1690, (176, 62, 52))]):
        d.rectangle([sx, sy, sx + 110, sy + 90], fill=c, outline=(40, 30, 20), width=5)
        d.line([sx, sy + 45, sx + 110, sy + 45], fill=(240, 232, 210), width=6)
    # trees
    scatter(d, rng, 260, (40, 40, 3960, 2960), rects + [(road[0] - 120, 0, road[2] + 120, 3000), (sq[0] - 120, sq[1] - 120, sq[2] + 120, sq[3] + 120),
            (1200, 1450, 1500, 1700), (1400, 600, 1900, 950), (1400, 2300, 1900, 2550), (2100, 400, 2400, 650), (2500, 1150, 2800, 1400), (2100, 2200, 2700, 2450)],
            45, 95, [(46, 82, 44), (54, 94, 50), (40, 72, 40), (70, 104, 52)], shape="tree")
    roofs = {"inn": ((164, 92, 58), (138, 74, 46)), "guardhouse": ((112, 116, 124), (90, 94, 102)), "smithy": ((84, 78, 76), (64, 60, 60)),
             "supply": ((168, 140, 84), (142, 116, 66)), "chapel": ((196, 190, 176), (168, 162, 148)), "stables": ((150, 120, 76), (124, 98, 60))}
    for b in L["buildings"]:
        building(d, b["rect"], *roofs[b["key"]], horizontal=(b["key"] not in ("chapel",)))
        x, y = b["door"]; d.rectangle([x - 12, y + 10, x + 12, y + 90], fill=(70, 46, 26), outline=(30, 20, 10), width=4)
    bx1, by1, bx2, by2 = next(b["rect"] for b in L["buildings"] if b["key"] == "chapel")
    d.ellipse([bx1 + 60, (by1 + by2) // 2 - 70, bx1 + 200, (by1 + by2) // 2 + 70], fill=(150, 144, 130), outline=(40, 30, 20), width=8)   # bell turret
    sx1, sy1, sx2, sy2 = next(b["rect"] for b in L["buildings"] if b["key"] == "smithy")
    d.rectangle([sx2 - 190, sy1 + 60, sx2 - 80, sy1 + 170], fill=(50, 46, 46), outline=(20, 18, 18), width=6); d.ellipse([sx2 - 165, sy1 + 85, sx2 - 105, sy1 + 145], fill=(226, 120, 44))
    ix1, iy1, ix2, iy2 = next(b["rect"] for b in L["buildings"] if b["key"] == "inn")
    d.ellipse([ix2 - 6, iy1 + 230, ix2 + 46, iy1 + 282], fill=(222, 140, 62), outline=(90, 50, 20), width=5)                               # the copper lantern
    for b in L["buildings"]:
        x1, y1, x2, y2 = b["rect"]; label(d, ((x1 + x2) // 2, y1 + 110 if b["key"] != "chapel" else y1 + 110), b["label"], 46)
    for t in L["labels"]: label(d, tuple(t["at"]), t["text"], 44)
    compass(d, 250, 2620); scalebar(d, 420, 2840)
    im.save(out, optimize=True)

def map_stables(L, out):
    rng = random.Random(42)
    im = Image.new("RGB", (4000, 3000), (128, 108, 74)); d = ImageDraw.Draw(im, "RGBA")
    scatter(d, rng, 380, (0, 0, 4000, 3000), [], 60, 200, [(122, 102, 70), (136, 114, 78), (116, 98, 66)])
    # cobbled street on the west
    d.rectangle([0, 0, 1000, 3000], fill=(150, 144, 132))
    for x in range(0, 1000, 100): d.line([x, 0, x, 3000], fill=(132, 126, 114), width=3)
    for y in range(0, 3000, 100): d.line([0, y, 1000, y], fill=(132, 126, 114), width=3)
    d.line([1000, 0, 1000, 3000], fill=(96, 90, 80), width=14)
    x1, y1, x2, y2 = L["building"]
    # fenced yard and scenery
    d.rectangle([2900, 700, 3700, 1500], outline=(84, 58, 34), width=14); d.rectangle([2914, 714, 3686, 1486], fill=(140, 120, 82))
    for x in range(2900, 3701, 200): d.rectangle([x - 14, 686, x + 14, 1514], fill=(84, 58, 34))
    d.rounded_rectangle([1500, 2000, 1900, 2110], radius=20, fill=(72, 56, 40), outline=(40, 30, 20), width=8); d.rounded_rectangle([1520, 2016, 1880, 2094], radius=14, fill=(62, 98, 118))   # trough
    for sx, sy in [(2640, 1260), (2660, 1340), (2640, 1520), (2720, 1560), (2800, 1330), (2820, 1500)]:                                    # feed sacks behind the stable
        d.rounded_rectangle([sx, sy, sx + 90, sy + 70], radius=22, fill=(196, 176, 130), outline=(110, 92, 60), width=5)
    scatter(d, rng, 60, (1100, 100, 3900, 2900), [(x1 - 300, y1 - 300, x2 + 400, y2 + 400), (2800, 600, 3800, 1600), (1400, 1900, 2000, 2200)], 50, 100,
            [(60, 92, 50), (52, 82, 46), (72, 104, 56)], shape="tree")
    # plank floor
    d.rectangle([x1 + 20, y1 + 24, x2 + 20, y2 + 24], fill=(60, 48, 34))
    d.rectangle(L["building"], fill=(158, 124, 82))
    for y in range(y1, y2, 50): d.line([x1, y, x2, y], fill=(134, 104, 68), width=4)
    for x in range(x1, x2, 100): d.line([x, y1, x, y2], fill=(146, 114, 76), width=2)
    # straw in the stalls
    for sx in range(x1, 2400, 200):
        d.rectangle([sx + 14, y1 + 14, sx + 186, y1 + 140], fill=(206, 178, 92)); d.rectangle([sx + 14, y2 - 140, sx + 186, y2 - 14], fill=(206, 178, 92))
    d.rectangle([2414, y1 + 14, x2 - 14, 1286], fill=(190, 160, 88))                    # Finn's stall
    for s in L["stallStubs"]: d.line(s, fill=(84, 58, 34), width=18)
    for s in L["partition"]: d.line(s, fill=(110, 72, 38), width=26)
    g = L["partitionGate"]; d.line(g, fill=(176, 126, 62), width=18)
    for gx in range(g[0] + 14, g[2], 22): d.line([gx, g[1] - 16, gx, g[1] + 16], fill=(90, 58, 30), width=4)
    # drain
    dx1, dy1, dx2, dy2 = L["drain"]
    d.rectangle([dx1 + 12, dy1 + 12, dx2 - 12, dy2 - 12], fill=(24, 30, 34), outline=(70, 76, 80), width=8)
    for gx in range(dx1 + 28, dx2 - 12, 20): d.line([gx, dy1 + 14, gx, dy2 - 14], fill=(96, 104, 110), width=6)
    d.polygon([(dx1 - 30, dy2 - 20), (dx1 + 20, dy1 - 10), (dx1 + 40, dy2 - 40)], fill=(64, 52, 40))                                     # broken stone
    # walls
    wall = (52, 38, 26)
    d.line([x1, y1, x2, y1], fill=wall, width=30); d.line([x2, y1, x2, y2], fill=wall, width=30); d.line([x2, y2, x1, y2], fill=wall, width=30)
    gap = L["doorGap"]
    d.line([x1, y2, x1, gap[3]], fill=wall, width=30); d.line([x1, gap[1], x1, y1], fill=wall, width=30)
    d.line([x1, gap[1], x1 - 95, gap[1] - 30], fill=(120, 84, 46), width=16); d.line([x1, gap[3], x1 - 95, gap[3] + 30], fill=(120, 84, 46), width=16)   # open doors
    label(d, ((x1 + x2) // 2, y1 - 110), "Northwick Stables", 52)
    label(d, (500, 250), "Street", 46); label(d, (3300, 620), "Paddock", 44); label(d, (dx1 - 40, dy2 + 90), "Drain", 40)
    compass(d, 250, 2620); scalebar(d, 420, 2840)
    im.save(out, optimize=True)

def map_watchtower(L, out):
    rng = random.Random(43)
    im = Image.new("RGB", (4000, 3000), (104, 122, 78)); d = ImageDraw.Draw(im, "RGBA")
    scatter(d, rng, 420, (0, 0, 4000, 3000), [], 60, 200, [(98, 116, 73), (112, 130, 84), (120, 124, 96)])
    cliff = [tuple(p) for p in L["cliff"]]
    # the drop south of the ridge
    d.polygon(cliff + [(4000, 3000), (0, 3000)], fill=(44, 58, 72))
    for i in range(6):
        off = 40 + i * 55
        d.line([(x, y + off) for x, y in cliff], fill=(58 + i * 6, 74 + i * 6, 88 + i * 6), width=10)
    d.line(cliff, fill=(70, 62, 52), width=34); d.line(cliff, fill=(150, 140, 120), width=10)
    # far below: the stream, the bridge, the cave mouth
    d.line([(900, 3000), (1500, 2880), (2300, 2860), (3100, 2960)], fill=(76, 120, 150), width=26)
    d.line([(1840, 2840), (1900, 2905)], fill=(196, 160, 104), width=20)
    d.ellipse([2600, 2800, 2700, 2860], fill=(18, 20, 24))
    # path from Northwick
    tx1, ty1, tx2, ty2 = L["tower"]
    d.line([(2000, 0), (2040, 400), (1980, 800), (2000, ty1)], fill=(150, 130, 96), width=150, joint="curve")
    d.line([(2000, 0), (2040, 400), (1980, 800), (2000, ty1)], fill=(176, 154, 114), width=110, joint="curve")
    # rocks and trees on the ridge
    scatter(d, rng, 70, (60, 60, 3940, 2450), [(tx1 - 250, ty1 - 250, tx2 + 500, ty2 + 250), (1750, 0, 2250, 1100)], 40, 110,
            [(126, 124, 118), (110, 108, 104), (140, 136, 126)])
    scatter(d, rng, 90, (60, 60, 3940, 2300), [(tx1 - 300, ty1 - 300, tx2 + 500, ty2 + 300), (1700, 0, 2300, 1100)], 50, 105,
            [(52, 84, 48), (60, 96, 54), (46, 74, 44)], shape="tree")
    # tower floor
    d.rectangle([tx1 + 24, ty1 + 28, tx2 + 24, ty2 + 28], fill=(48, 52, 44))
    d.rectangle(L["tower"], fill=(150, 146, 138))
    for x in range(tx1, tx2, 100): d.line([x, ty1, x, ty2], fill=(132, 128, 120), width=4)
    for y in range(ty1, ty2, 100): d.line([tx1, y, tx2, y], fill=(132, 128, 120), width=4)
    # concealed stair chamber (only seen once the secret door is opened)
    d.rectangle([tx1, 1600, 1800, ty2], fill=(64, 62, 60))
    for i in range(6): d.line([tx1 + 14, 1620 + i * 46, 1786, 1620 + i * 46], fill=(104 - i * 10, 102 - i * 10, 98 - i * 10), width=18)
    # damaged staircase, NE interior
    for i in range(5): d.rectangle([2180 + i * 40, 1160, 2212 + i * 40, 1340], fill=(120 + i * 6, 116 + i * 6, 108 + i * 6), outline=(70, 66, 60), width=4)
    d.polygon([(2300, 1160), (2390, 1160), (2390, 1250)], fill=(150, 146, 138))
    # carvings on the NW interior wall
    for cx in (1680, 1760, 1840): d.arc([cx - 30, 1120, cx + 30, 1200], 180, 360, fill=(90, 84, 74), width=8)
    # loose masonry in front of the secret door, rubble at the collapsed east wall
    for (rx, ry, rr) in [(1880, 1700, 46), (1940, 1760, 40), (1900, 1800, 34), (1960, 1690, 30), (2410, 1450, 60), (2480, 1520, 52), (2440, 1580, 44), (2560, 1470, 40), (2620, 1540, 50), (2700, 1500, 46), (2760, 1560, 34)]:
        d.ellipse([rx - rr, ry - int(rr * .8), rx + rr, ry + int(rr * .8)], fill=(128, 124, 116), outline=(84, 80, 74), width=5)
    # walls
    stone = (72, 70, 66)
    for s in L["towerWalls"] + L["stairChamber"]: d.line(s, fill=stone, width=44)
    for s in L["towerWalls"] + L["stairChamber"]: d.line(s, fill=(108, 106, 100), width=14)
    d.line(L["secretDoor"], fill=stone, width=44); d.line(L["secretDoor"], fill=(108, 106, 100), width=14)      # reads as wall
    # ivy
    scatter(d, rng, 46, (tx1 - 40, ty1 - 40, tx2 + 40, ty1 + 30), [(1900, ty1 - 60, 2100, ty1 + 60)], 16, 34, [(58, 104, 54), (48, 88, 46)])
    scatter(d, rng, 40, (tx1 - 40, ty1, tx1 + 30, ty2), [], 16, 34, [(58, 104, 54), (48, 88, 46)])
    label(d, (2000, ty1 - 150), "Old Northern Watchtower", 52)
    label(d, (2000, 110), "To Northwick", 44); label(d, (3200, 2380), "Overlook", 44); label(d, (2000, 2940), "Crow's Tooth & the bridge, far below", 40)
    compass(d, 250, 2300); scalebar(d, 420, 2460)
    im.save(out, optimize=True)

# --------------------------------------------------------------------------- theater cards
def vgrad(size, stops):
    w, h = size; im = Image.new("RGB", size); px = im.load()
    for y in range(h):
        t = y / (h - 1)
        for i in range(len(stops) - 1):
            (t0, c0), (t1, c1) = stops[i], stops[i + 1]
            if t0 <= t <= t1:
                k = (t - t0) / (t1 - t0 or 1); c = tuple(int(c0[j] + (c1[j] - c0[j]) * k) for j in range(3)); break
        for x in range(w): px[x, y] = c
    return im

def glow(im, xy, r, color, strength=1.0):
    layer = Image.new("RGB", im.size, (0, 0, 0)); d = ImageDraw.Draw(layer)
    x, y = xy; d.ellipse([x - r, y - r, x + r, y + r], fill=tuple(int(c * strength) for c in color))
    layer = layer.filter(ImageFilter.GaussianBlur(r // 2))
    from PIL import ImageChops
    return ImageChops.add(im, layer)

def caption(im, title):
    d = ImageDraw.Draw(im, "RGBA")
    d.rectangle([0, 960, 1920, 1080], fill=(0, 0, 0, 120))
    d.text((70, 1020), title.upper(), font=font(SERIF_B, 40), fill=(236, 226, 204), anchor="lm")
    d.text((1850, 1020), "Shadows Over Northwick", font=font(SERIF, 30), fill=(190, 180, 160), anchor="rm")
    vig = Image.new("L", im.size, 0); ImageDraw.Draw(vig).ellipse([-300, -200, 2220, 1280], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(180))
    return Image.composite(im, Image.new("RGB", im.size, (6, 6, 10)), vig)

def totm(out_dir):
    S = (1920, 1080); rng = random.Random(7)
    # 08 Northwick Arrival — night, lit windows
    im = vgrad(S, [(0, (10, 14, 34)), (.55, (30, 36, 70)), (.78, (96, 64, 58)), (1, (20, 16, 18))]); d = ImageDraw.Draw(im)
    for _ in range(170): x, y = rng.randint(0, 1920), rng.randint(0, 520); d.point((x, y), fill=(220, 220, 240))
    d.polygon([(0, 760), (300, 640), (700, 720), (1100, 610), (1500, 700), (1920, 630), (1920, 1080), (0, 1080)], fill=(20, 24, 40))
    x = 80
    while x < 1850:
        w, h = rng.randint(120, 220), rng.randint(120, 240); base = 900
        d.rectangle([x, base - h, x + w, base], fill=(12, 12, 18)); d.polygon([(x - 14, base - h), (x + w // 2, base - h - rng.randint(50, 110)), (x + w + 14, base - h)], fill=(12, 12, 18))
        for _ in range(rng.randint(1, 3)):
            wx, wy = x + rng.randint(16, w - 40), base - rng.randint(40, h - 20); d.rectangle([wx, wy, wx + 22, wy + 30], fill=(244, 188, 96))
        x += w + rng.randint(10, 60)
    d.polygon([(860, 1080), (930, 900), (990, 900), (1060, 1080)], fill=(44, 36, 34))
    im = glow(im, (960, 880), 260, (120, 70, 30), .7)
    caption(im, "Northwick Arrival").save(os.path.join(out_dir, "totm-northwick-arrival.jpg"), quality=88)
    # 09 Copper Lantern Inn — warm interior
    im = vgrad(S, [(0, (30, 16, 10)), (.6, (58, 32, 18)), (1, (22, 12, 8))]); d = ImageDraw.Draw(im)
    for x in range(0, 1920, 240): d.rectangle([x, 0, x + 26, 1080], fill=(26, 14, 8))
    d.rectangle([0, 150, 1920, 190], fill=(24, 12, 8))
    for wx in (220, 1500): d.rectangle([wx, 300, wx + 200, 560], fill=(150, 170, 190)); d.line([wx + 100, 300, wx + 100, 560], fill=(30, 16, 10), width=10); d.line([wx, 430, wx + 200, 430], fill=(30, 16, 10), width=10)
    d.rectangle([0, 820, 1920, 1080], fill=(34, 18, 10))
    for tx in (380, 960, 1540): d.ellipse([tx - 190, 780, tx + 190, 860], fill=(74, 44, 24)); d.rectangle([tx - 14, 850, tx + 14, 1000], fill=(40, 22, 12))
    d.line([960, 190, 960, 330], fill=(20, 12, 8), width=8); d.polygon([(905, 330), (1015, 330), (995, 450), (925, 450)], fill=(196, 112, 52)); d.rectangle([925, 350, 995, 430], fill=(255, 214, 130))
    im = glow(im, (960, 400), 420, (150, 90, 36), 1.0); im = glow(im, (960, 400), 120, (120, 100, 60), 1.0)
    caption(im, "The Copper Lantern Inn").save(os.path.join(out_dir, "totm-copper-lantern-inn.jpg"), quality=88)
    # 10 Northwick Market — day
    im = vgrad(S, [(0, (120, 168, 208)), (.55, (214, 220, 204)), (.7, (150, 142, 120)), (1, (104, 96, 80))]); d = ImageDraw.Draw(im)
    d.polygon([(0, 640), (260, 560), (520, 620), (900, 540), (1300, 610), (1640, 550), (1920, 600), (1920, 760), (0, 760)], fill=(98, 122, 96))
    x = 40
    while x < 1880:
        w, h = rng.randint(150, 240), rng.randint(140, 220)
        d.rectangle([x, 720 - h, x + w, 720], fill=(170, 150, 120)); d.polygon([(x - 16, 720 - h), (x + w // 2, 720 - h - 80), (x + w + 16, 720 - h)], fill=rng.choice([(150, 84, 60), (110, 100, 104), (160, 130, 80)]))
        x += w + rng.randint(4, 30)
    for i, sx in enumerate(range(120, 1800, 300)):
        c = [(186, 62, 52), (58, 98, 150), (214, 174, 74), (72, 130, 84)][i % 4]
        d.polygon([(sx, 760), (sx + 240, 760), (sx + 210, 700), (sx + 30, 700)], fill=c)
        for k in range(0, 240, 60): d.polygon([(sx + k, 760), (sx + k + 30, 760), (sx + 30 + k * .75 + 22, 700), (sx + 30 + k * .75, 700)], fill=(240, 232, 214))
        d.rectangle([sx + 14, 760, sx + 226, 880], fill=(96, 66, 40)); d.rectangle([sx + 14, 800, sx + 226, 830], fill=(130, 92, 56))
    caption(im, "Northwick Market").save(os.path.join(out_dir, "totm-northwick-market.jpg"), quality=88)
    # 11 The Goblin Prisoner — behind the stable
    im = vgrad(S, [(0, (20, 18, 16)), (.7, (40, 32, 24)), (1, (16, 14, 12))]); d = ImageDraw.Draw(im)
    for x in range(0, 1920, 120): d.rectangle([x, 0, x + 108, 760], fill=(46 + (x // 120 % 3) * 5, 34, 24)); d.line([x + 108, 0, x + 108, 760], fill=(14, 10, 8), width=12)
    d.rectangle([0, 760, 1920, 1080], fill=(60, 50, 32))
    for sx, sy in [(1250, 640), (1420, 660), (1330, 560), (1560, 690)]: d.rounded_rectangle([sx, sy, sx + 190, sy + 130], radius=40, fill=(150, 132, 92), outline=(90, 76, 50), width=6)
    gx, gy = 900, 720                                                                    # small figure, hands raised
    d.ellipse([gx - 46, gy - 150, gx + 46, gy - 66], fill=(52, 78, 46)); d.polygon([(gx - 46, gy - 110), (gx - 110, gy - 140), (gx - 50, gy - 86)], fill=(52, 78, 46)); d.polygon([(gx + 46, gy - 110), (gx + 110, gy - 140), (gx + 50, gy - 86)], fill=(52, 78, 46))
    d.rounded_rectangle([gx - 50, gy - 70, gx + 50, gy + 60], radius=24, fill=(74, 58, 40)); d.line([gx - 44, gy - 50, gx - 96, gy - 150], fill=(52, 78, 46), width=18); d.line([gx + 44, gy - 50, gx + 96, gy - 150], fill=(52, 78, 46), width=18)
    d.ellipse([gx - 22, gy - 118, gx - 8, gy - 104], fill=(236, 210, 110)); d.ellipse([gx + 8, gy - 118, gx + 22, gy - 104], fill=(236, 210, 110))
    im = glow(im, (520, 420), 380, (130, 84, 36), .9)
    caption(im, "The Goblin Prisoner").save(os.path.join(out_dir, "totm-goblin-prisoner.jpg"), quality=88)
    # 12 Northern Watchtower — ridge at dusk
    im = vgrad(S, [(0, (38, 34, 78)), (.45, (150, 84, 96)), (.68, (232, 150, 88)), (.8, (120, 90, 80)), (1, (30, 30, 34))]); d = ImageDraw.Draw(im)
    im = glow(im, (1380, 700), 260, (120, 80, 30), 1.0); d = ImageDraw.Draw(im)
    d.polygon([(0, 800), (300, 730), (640, 780), (1000, 720), (1400, 770), (1920, 720), (1920, 1080), (0, 1080)], fill=(70, 62, 78))
    d.polygon([(0, 1080), (0, 860), (360, 700), (700, 560), (980, 520), (1250, 640), (1560, 800), (1920, 900), (1920, 1080)], fill=(22, 24, 26))
    tx = 820
    d.polygon([(tx, 560), (tx, 300), (tx + 40, 300), (tx + 40, 340), (tx + 80, 340), (tx + 80, 270), (tx + 130, 270), (tx + 130, 350), (tx + 170, 380), (tx + 190, 560)], fill=(16, 16, 20))
    d.rectangle([tx + 70, 420, tx + 100, 470], fill=(232, 150, 88))
    caption(im, "The Old Northern Watchtower").save(os.path.join(out_dir, "totm-northern-watchtower.jpg"), quality=88)
    # 13 Forgotten Passage — stair down into the hill
    im = Image.new("RGB", S, (10, 12, 16)); d = ImageDraw.Draw(im)
    for i in range(14):
        k = i / 13; w = int(1500 - 1150 * k); h = int(900 - 700 * k); cx, cy = 960, int(470 + 150 * k); v = int(70 - 54 * k)
        d.rectangle([cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2], fill=(v, v + 4, v + 12), outline=(max(v - 16, 0), max(v - 14, 0), max(v - 8, 0)), width=6)
    for i in range(9):
        y = 1000 - i * 52; w = 1300 - i * 120
        d.rectangle([960 - w // 2, y, 960 + w // 2, y + 40], fill=(64 - i * 5, 66 - i * 5, 74 - i * 5))
    for a in range(0, 91, 15):
        r = 420; d.line([(180, 0), (180 + r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))], fill=(120, 126, 140), width=2)
    for r in (120, 220, 320, 420): d.arc([180 - r, -r, 180 + r, r], 0, 90, fill=(120, 126, 140), width=2)
    im = glow(im, (960, 120), 300, (50, 60, 80), .9)
    caption(im, "The Forgotten Passage").save(os.path.join(out_dir, "totm-forgotten-passage.jpg"), quality=88)

# --------------------------------------------------------------------------- portraits & tokens
NPC_COLORS = {"hilda-barleybrook": (150, 84, 52), "captain-rowan-hale": (58, 78, 110), "durgan-ironhand": (84, 74, 70), "pella-quickstep": (128, 104, 44),
              "sister-elowen": (112, 100, 136), "finn-ashwood": (86, 112, 70), "nibbik": (64, 96, 58)}

def npc_art(npcs, port_dir, tok_dir):
    for n in npcs:
        base = NPC_COLORS[n["slug"]]; pale = tuple(min(255, int(c * .45 + 150)) for c in base)
        initials = "".join(w[0] for w in n["name"].replace("Captain ", "").replace("Sister ", "").split())[:2]
        # token: 512 transparent disc, same family as the PC tokens
        t = Image.new("RGBA", (512, 512), (0, 0, 0, 0)); d = ImageDraw.Draw(t)
        d.ellipse([10, 10, 502, 502], fill=pale + (255,)); d.ellipse([34, 34, 478, 478], fill=base + (255,)); d.ellipse([46, 46, 466, 466], outline=(20, 24, 22, 255), width=5)
        d.text((256, 226), initials, font=font(SANS_B, 190), fill=pale + (255,), anchor="mm")
        d.text((256, 372), n["role"].upper(), font=font(SANS_B, 34), fill=(255, 255, 255, 255), anchor="mm")
        t.save(os.path.join(tok_dir, n["slug"] + ".webp"), lossless=True)
        # portrait: 512 square
        p = vgrad((512, 512), [(0, tuple(int(c * .55) for c in base)), (1, tuple(int(c * 1.05) if c * 1.05 < 255 else 255 for c in base))]); d = ImageDraw.Draw(p)
        d.rectangle([14, 14, 498, 498], outline=pale, width=6)
        d.text((256, 200), initials, font=font(SERIF_B, 210), fill=pale, anchor="mm")
        f = font(SERIF_B, 38 if len(n["name"]) < 17 else 32)
        d.text((256, 372), n["name"], font=f, fill=(255, 255, 255), anchor="mm")
        d.text((256, 426), n["role"].upper(), font=font(SANS_B, 24), fill=pale, anchor="mm")
        p.save(os.path.join(port_dir, n["slug"] + ".webp"), quality=90)

# --------------------------------------------------------------------------- handouts
PARCH, INK = (226, 208, 168), (70, 50, 28)

def parchment(size, seed, torn=False):
    rng = random.Random(seed); im = Image.new("RGB", size, PARCH); d = ImageDraw.Draw(im, "RGBA")
    for _ in range(140):
        x, y, r = rng.randint(0, size[0]), rng.randint(0, size[1]), rng.randint(40, 200)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(rng.choice([200, 236]), rng.choice([180, 216]), rng.choice([136, 176]), 26))
    im = im.filter(ImageFilter.GaussianBlur(14)); d = ImageDraw.Draw(im, "RGBA")
    d.rectangle([18, 18, size[0] - 18, size[1] - 18], outline=(120, 92, 54, 255), width=6)
    if torn:
        pts = [(size[0], 0)] + [(size[0] - rng.randint(60, 260), y) for y in range(0, size[1] + 1, 60)] + [(size[0], size[1])]
        d.polygon(pts, fill=(24, 20, 16, 255))
        pts = [(0, size[1])] + [(x, size[1] - rng.randint(40, 170)) for x in range(0, size[0] + 1, 70)] + [(size[0], size[1])]
        d.polygon(pts, fill=(24, 20, 16, 255))
    return im

def handouts(out_dir):
    # regional map — player-safe: no passage
    im = parchment((1800, 1200), 11); d = ImageDraw.Draw(im)
    d.line([(60, 800), (420, 835), (838, 880)], fill=(84, 112, 128), width=10); d.line([(838, 880), (940, 930), (1010, 985)], fill=(84, 112, 128), width=10)   # stream rising at Crow's Tooth
    road = [(900, 40), (900, 160), (920, 420), (880, 600), (840, 780), (838, 930), (760, 1160)]
    d.line(road, fill=INK, width=9, joint="curve")
    for bx, by in [(850, 150), (905, 140), (860, 205), (915, 200), (800, 180)]: d.rectangle([bx, by, bx + 42, by + 34], outline=INK, width=5)
    d.text((990, 170), "NORTHWICK", font=font(SERIF_B, 54), fill=INK, anchor="lm")
    d.line([(1000, 640), (1300, 596), (1600, 644)], fill=INK, width=6)
    for hx in range(1040, 1600, 70): d.line([(hx, 640 - abs(hx - 1300) // 8 + 8), (hx - 8, 668 - abs(hx - 1300) // 8 + 8)], fill=INK, width=4)
    d.line([(892, 500), (1060, 530), (1205, 560)], fill=INK, width=4)
    d.polygon([(1200, 596), (1200, 540), (1212, 540), (1212, 552), (1226, 552), (1226, 534), (1240, 534), (1240, 596)], outline=INK, fill=PARCH, width=5)
    d.text((1300, 486), "Old Northern Watchtower", font=font(SERIF_B, 38), fill=INK, anchor="mm")
    d.polygon([(1040, 990), (1130, 830), (1180, 892), (1250, 786), (1320, 920), (1400, 990)], outline=INK, width=7)
    d.pieslice([1090, 944, 1150, 1036], 180, 360, fill=INK)
    d.text((1230, 1050), "Crow's Tooth Hill", font=font(SERIF_B, 40), fill=INK, anchor="mm")
    d.line([(838, 852), (838, 908)], fill=INK, width=22); d.text((800, 930), "the bridge", font=font(SERIF, 36), fill=INK, anchor="rm")
    d.text((880, 390), "about an hour on foot", font=font(SERIF, 32), fill=INK, anchor="rm")
    d.text((730, 1140), "to Briar Glen", font=font(SERIF, 34), fill=INK, anchor="rm")
    d.ellipse([1590, 90, 1710, 210], outline=INK, width=5); d.polygon([(1650, 96), (1668, 150), (1650, 204), (1632, 150)], fill=INK); d.text((1650, 62), "N", font=font(SERIF_B, 40), fill=INK, anchor="mm")
    d.text((90, 90), "The hills south of Northwick", font=font(SERIF_B, 40), fill=INK, anchor="lm")
    d.text((90, 140), "copied from the guardhouse wall", font=font(SERIF, 30), fill=INK, anchor="lm")
    im.save(os.path.join(out_dir, "regional-map.png"), optimize=True)

    # watchtower map fragment — torn, shows the passage into the old tunnels
    im = parchment((1800, 1200), 12, torn=True); d = ImageDraw.Draw(im)
    d.polygon([(250, 170), (250, 110), (268, 110), (268, 128), (290, 128), (290, 100), (312, 100), (312, 170)], outline=INK, fill=PARCH, width=6)
    d.text((350, 130), "the watch-tower", font=font(SERIF, 40), fill=INK, anchor="lm")
    pts = [(282, 180), (300, 300), (380, 420), (520, 520), (700, 590), (900, 635)]
    for a, b in zip(pts, pts[1:]):
        n = 6
        for i in range(n):
            if i % 2 == 0:
                p = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); q = (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n); d.line([p, q], fill=INK, width=8)
    d.text((330, 480), "the stair", font=font(SERIF, 34), fill=INK, anchor="lm")
    for cx, cy, rx, ry, name in [(1050, 640, 150, 90, "old tunnels"), (1250, 360, 140, 100, ""), (1250, 860, 160, 95, "old shrine")]:
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=INK, width=7)
        if name: d.text((cx, cy), name, font=font(SERIF_B, 32), fill=INK, anchor="mm")
    d.line([(1110, 560), (1195, 450)], fill=INK, width=7); d.line([(1120, 722), (1180, 778)], fill=INK, width=7)
    d.ellipse([1225, 905, 1275, 935], outline=INK, width=5); d.line([(1250, 905), (1250, 890)], fill=INK, width=5)                               # a small bell
    f = font(SERIF_B, 34)
    d.text((120, 800), "Let the faithful ring the Bell,", font=f, fill=INK, anchor="lm")
    d.text((120, 850), "and let the creatures of darkness", font=f, fill=INK, anchor="lm")
    d.text((120, 900), "flee before its sound.", font=f, fill=INK, anchor="lm")
    im.save(os.path.join(out_dir, "watchtower-map-fragment.png"), optimize=True)

    # Saint Arlen illustration — a robed figure with a bell, an eight-legged creature turning away
    im = parchment((1200, 1200), 13); d = ImageDraw.Draw(im)
    d.rectangle([70, 70, 1130, 1130], outline=INK, width=5); d.rectangle([92, 92, 1108, 1108], outline=INK, width=2)
    d.line([(120, 930), (1080, 930)], fill=INK, width=6)
    fx, fy = 330, 930
    d.polygon([(fx - 90, fy), (fx - 50, fy - 330), (fx + 50, fy - 330), (fx + 100, fy)], outline=INK, width=7)
    d.ellipse([fx - 46, fy - 440, fx + 46, fy - 348], outline=INK, width=7); d.arc([fx - 78, fy - 472, fx + 78, fy - 316], 200, 340, fill=INK, width=4)   # halo
    d.line([(fx + 40, fy - 300), (fx + 190, fy - 400)], fill=INK, width=9)
    bx, by = fx + 210, fy - 400
    d.polygon([(bx - 34, by + 60), (bx - 22, by), (bx + 22, by), (bx + 34, by + 60)], outline=INK, width=6); d.line([(bx, by), (bx, by - 22)], fill=INK, width=6); d.ellipse([bx - 7, by + 60, bx + 7, by + 74], fill=INK)
    for r in (70, 110, 150): d.arc([bx - r, by + 30 - r, bx + r, by + 30 + r], 310, 50, fill=INK, width=3)
    sx, sy = 860, 760
    d.ellipse([sx - 110, sy - 80, sx + 110, sy + 80], outline=INK, width=8); d.ellipse([sx - 180, sy - 30, sx - 100, sy + 40], outline=INK, width=8)
    for i, (dx, up) in enumerate([(-70, 1), (-25, 1), (25, 1), (70, 1), (-70, -1), (-25, -1), (25, -1), (70, -1)]):
        kx, ky = sx + dx * 1.9, sy - up * 150
        d.line([(sx + dx, sy - up * 60), (kx, ky), (kx + 40, sy + (170 if up > 0 else 170))], fill=INK, width=6, joint="curve")
    for ex in (-170, -150, -130): d.ellipse([sx + ex - 5, sy - 10, sx + ex + 5, sy], fill=INK)
    d.text((600, 1030), "SAINT ARLEN AND THE CREATURE OF THE HILLS", font=font(SERIF_B, 30), fill=INK, anchor="mm")
    im.save(os.path.join(out_dir, "saint-arlen-illustration.png"), optimize=True)

def main():
    layout = json.load(open(sys.argv[1])); pkg = sys.argv[2]
    dirs = {k: os.path.join(pkg, "assets", *k.split("/")) for k in ("maps", "theater", "actors/portraits", "actors/tokens", "handouts")}
    for p in dirs.values(): os.makedirs(p, exist_ok=True)
    map_northwick(layout["northwick"], os.path.join(dirs["maps"], layout["northwick"]["map"]))
    map_stables(layout["stables"], os.path.join(dirs["maps"], layout["stables"]["map"]))
    map_watchtower(layout["watchtower"], os.path.join(dirs["maps"], layout["watchtower"]["map"]))
    totm(dirs["theater"])
    npc_art(layout["npcs"], dirs["actors/portraits"], dirs["actors/tokens"])
    handouts(dirs["handouts"])
    missing = [f for _, f in layout["theater"] if not os.path.exists(os.path.join(dirs["theater"], f))]
    assert not missing, missing
    print("session-two art written to", pkg)

if __name__ == "__main__":
    main()

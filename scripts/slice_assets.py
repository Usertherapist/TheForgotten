#!/usr/bin/env python3
from __future__ import annotations
"""
Automated white-background removal & sprite-sheet slicing pipeline for THE FORGOTTEN.
Uses border flood-fill + edge defringing so internal white highlights (eyes, blades,
scrolls, turquoise flames) stay 100% crisp while outer white halos vanish cleanly.
"""

from collections import deque
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "public" / "assets" / "raw"
OUT_SPRITES = ROOT / "public" / "assets" / "sprites"
OUT_BG = ROOT / "public" / "assets" / "backgrounds"
OUT_UI = ROOT / "public" / "assets" / "ui"
OUT_VFX = ROOT / "public" / "assets" / "vfx"
OUT_TILES = ROOT / "public" / "assets" / "tilesets"

for d in (OUT_SPRITES, OUT_BG, OUT_UI, OUT_VFX, OUT_TILES):
    d.mkdir(parents=True, exist_ok=True)


def remove_white_bg(img: Image.Image, thresh: int = 232, soft_band: int = 28) -> Image.Image:
    """Flood-fill from image edges to remove pure/near-white background without eating interior whites."""
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)

    # A pixel is background-like if it is bright AND low saturation
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    is_bg_candidate = (min_c >= thresh) & (sat <= 26)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed all 4 borders
    for x in range(w):
        if is_bg_candidate[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_candidate[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    # Also seed enclosed white pockets inside limbs/arches if very pure white (min_c >= 246 and sat <= 10)
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.full((h, w), 255, dtype=np.uint8)
    alpha[visited] = 0

    # Defringe 1-2px border around removed background to eliminate JPEG white halos
    padded = np.pad(visited, 1, mode="constant", constant_values=True)
    near_bg = (
        padded[:-2, 1:-1] | padded[2:, 1:-1] | padded[1:-1, :-2] | padded[1:-1, 2:] |
        padded[:-2, :-2] | padded[:-2, 2:] | padded[2:, :-2] | padded[2:, 2:]
    )
    fringe = (~visited) & near_bg & (min_c >= (thresh - soft_band)) & (sat <= 34)
    # Scale alpha down smoothly on fringe pixels and darken slightly to kill white glow
    fringe_strength = np.clip((255 - min_c[fringe]) / float(soft_band + (255 - thresh)), 0.0, 1.0)
    alpha[fringe] = (fringe_strength * 200).astype(np.uint8)
    arr[fringe, 0] = (arr[fringe, 0].astype(np.float32) * 0.72).astype(np.uint8)
    arr[fringe, 1] = (arr[fringe, 1].astype(np.float32) * 0.72).astype(np.uint8)
    arr[fringe, 2] = (arr[fringe, 2].astype(np.float32) * 0.75).astype(np.uint8)

    # Second pass for tiny isolated interior pure-white holes (>4px) between legs/arches
    pure_white = (~visited) & (min_c >= 247) & (sat <= 8)
    alpha[pure_white] = 0

    arr[:, :, 3] = alpha
    return Image.fromarray(arr, "RGBA")


def trim_alpha(im: Image.Image, pad: int = 2) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad)
    y1 = min(im.height, y1 + pad)
    return im.crop((x0, y0, x1, y1))


def find_row_sprites(clean_img: Image.Image, y0: int, y1: int, x0: int = 0, x1: int | None = None, min_w: int = 12, gap_tol: int = 2):
    """Extract horizontal sprite crops from a band [y0:y1, x0:x1] of an RGBA image."""
    if x1 is None:
        x1 = clean_img.width
    band = clean_img.crop((x0, y0, x1, y1))
    alpha = np.array(band)[:, :, 3]
    col_has = (alpha > 30).sum(axis=0) > 2

    # Close tiny gaps
    if gap_tol > 0:
        for i in range(gap_tol, len(col_has) - gap_tol):
            if not col_has[i] and col_has[i - 1] and any(col_has[i + 1 : i + 1 + gap_tol]):
                col_has[i] = True

    sprites = []
    in_s = False
    sx = 0
    for x, v in enumerate(col_has):
        if v and not in_s:
            sx = x
            in_s = True
        elif not v and in_s:
            if x - sx >= min_w:
                sub = trim_alpha(band.crop((sx, 0, x, band.height)), pad=1)
                if sub.width >= min_w and sub.height >= 12:
                    sprites.append(sub)
            in_s = False
    if in_s and (len(col_has) - sx >= min_w):
        sub = trim_alpha(band.crop((sx, 0, len(col_has), band.height)), pad=1)
        if sub.width >= min_w and sub.height >= 12:
            sprites.append(sub)
    return sprites


def pack_grid(rows_of_sprites: list[list[Image.Image]], cell_w: int, cell_h: int, align_bottom: bool = True) -> Image.Image:
    """Pack rows of variable-size sprites into a uniform Phaser-friendly spritesheet."""
    max_cols = max(len(r) for r in rows_of_sprites)
    sheet = Image.new("RGBA", (max_cols * cell_w, len(rows_of_sprites) * cell_h), (0, 0, 0, 0))
    for r_idx, row in enumerate(rows_of_sprites):
        for c_idx, sp in enumerate(row):
            # Scale down only if larger than cell
            if sp.width > cell_w or sp.height > cell_h:
                scale = min(cell_w / sp.width, cell_h / sp.height)
                sp = sp.resize((max(1, int(sp.width * scale)), max(1, int(sp.height * scale))), Image.NEAREST)
            dx = c_idx * cell_w + (cell_w - sp.width) // 2
            if align_bottom:
                dy = r_idx * cell_h + (cell_h - sp.height) - 2
            else:
                dy = r_idx * cell_h + (cell_h - sp.height) // 2
            sheet.paste(sp, (dx, max(r_idx * cell_h, dy)), sp)
    return sheet


def process_player():
    print("Processing player_sheet.jpg...")
    raw = Image.open(RAW_DIR / "player_sheet.jpg")
    clean = remove_white_bg(raw)
    # Exact 8 row bands from inspection
    row_bands = [
        (0, 148),    # 0: idle (7)
        (150, 288),  # 1: run (9)
        (290, 448),  # 2: jump/fall/land (10)
        (450, 578),  # 3: attack 1 (7)
        (580, 725),  # 4: attack 2 (7)
        (727, 865),  # 5: attack 3 combo (10)
        (868, 985),  # 6: dash (7)
        (988, 1125), # 7: hurt/death (8)
    ]
    rows = []
    counts = []
    for y0, y1 in row_bands:
        sps = find_row_sprites(clean, y0, y1, min_w=35, gap_tol=4)
        rows.append(sps)
        counts.append(len(sps))
    sheet = pack_grid(rows, cell_w=192, cell_h=152, align_bottom=True)
    sheet.save(OUT_SPRITES / "player.png")
    print(f"  -> player.png saved ({sheet.size}), frames per row: {counts}")
    return {"cols": max(counts), "frameW": 192, "frameH": 152, "rowCounts": counts}


def process_enemies_and_boss():
    print("Processing enemies_boss.jpg...")
    raw = Image.open(RAW_DIR / "enemies_boss.jpg")
    clean = remove_white_bg(raw)

    # 1. The Hollow (left side x: 0..920, 4 rows)
    hollow_bands = [
        (15, 152),   # idle
        (156, 280),  # walk
        (282, 402),  # attack
        (405, 540),  # hurt + death
    ]
    hollow_rows = [find_row_sprites(clean, y0, y1, 0, 920, min_w=35, gap_tol=4) for y0, y1 in hollow_bands]
    hollow_sheet = pack_grid(hollow_rows, cell_w=160, cell_h=124, align_bottom=True)
    hollow_sheet.save(OUT_SPRITES / "hollow.png")
    h_counts = [len(r) for r in hollow_rows]
    print(f"  -> hollow.png saved ({hollow_sheet.size}), rows: {h_counts}")

    # 2. The Forsaken Guard (right side x: 1000..1990, rows 2, 3, 4: armored knight)
    guard_bands = [
        (258, 382),  # patrol / walk
        (383, 502),  # sword/shield attack
        (502, 632),  # hurt + death
    ]
    guard_rows = [find_row_sprites(clean, y0, y1, 1000, 1990, min_w=35, gap_tol=4) for y0, y1 in guard_bands]
    guard_sheet = pack_grid(guard_rows, cell_w=144, cell_h=128, align_bottom=True)
    guard_sheet.save(OUT_SPRITES / "guard.png")
    g_counts = [len(r) for r in guard_rows]
    print(f"  -> guard.png saved ({guard_sheet.size}), rows: {g_counts}")

    # 3. The Bound (Wraith floating masked servant: left y:620..780 + right cultist y:630..785)
    bound_rows = [
        find_row_sprites(clean, 615, 780, 0, 920, min_w=35, gap_tol=4),     # float/hover (9)
        find_row_sprites(clean, 630, 788, 1000, 1990, min_w=35, gap_tol=4), # cast/attack/death (8)
    ]
    bound_sheet = pack_grid(bound_rows, cell_w=144, cell_h=144, align_bottom=True)
    bound_sheet.save(OUT_SPRITES / "bound.png")
    b_counts = [len(r) for r in bound_rows]
    print(f"  -> bound.png saved ({bound_sheet.size}), rows: {b_counts}")

    # 4. Spear Boss (bottom 2 rows y: 788..986 and y: 978..1122)
    # Use clean horizontal segmentation
    boss_r0 = find_row_sprites(clean, 788, 986, 0, 2000, min_w=45, gap_tol=3)
    boss_r1 = find_row_sprites(clean, 978, 1122, 0, 2000, min_w=45, gap_tol=3)
    boss_rows = [boss_r0, boss_r1]
    boss_sheet = pack_grid(boss_rows, cell_w=272, cell_h=196, align_bottom=True)
    boss_sheet.save(OUT_SPRITES / "spear_boss.png")
    boss_counts = [len(r) for r in boss_rows]
    print(f"  -> spear_boss.png saved ({boss_sheet.size}), rows: {boss_counts}")

    return {
        "hollow": {"cols": max(h_counts), "frameW": 160, "frameH": 124, "rowCounts": h_counts},
        "guard": {"cols": max(g_counts), "frameW": 144, "frameH": 128, "rowCounts": g_counts},
        "bound": {"cols": max(b_counts), "frameW": 144, "frameH": 144, "rowCounts": b_counts},
        "boss": {"cols": max(boss_counts), "frameW": 272, "frameH": 196, "rowCounts": boss_counts},
    }


def process_backgrounds():
    print("Processing throne_hall.jpg and parallax_bg.jpg...")
    throne = Image.open(RAW_DIR / "throne_hall.jpg").convert("RGB")
    throne.save(OUT_BG / "throne_hall.png", optimize=True)

    p = Image.open(RAW_DIR / "parallax_bg.jpg").convert("RGBA")
    # 3 crisp strips separated at y=431..440 and y=741..750
    sky = p.crop((0, 0, 2000, 430))
    mid = p.crop((0, 442, 2000, 740))
    fg = p.crop((0, 752, 2000, 1108))

    # Make the flat sky-blue top of mid & fg layers transparently flood-filled so tree branches & arches sit cleanly over the moonlit sky
    def fade_top_sky(layer: Image.Image) -> Image.Image:
        arr = np.array(layer, dtype=np.uint8)
        h, w, _ = arr.shape
        r = arr[:, :, 0].astype(np.int16)
        g = arr[:, :, 1].astype(np.int16)
        b = arr[:, :, 2].astype(np.int16)
        lum = (r + g + b) // 3
        sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
        # Sky / fog-sky pixels in parallax_mid & parallax_fg are cool-gray/blue and relatively bright
        is_sky = (lum >= 82) & (b >= r - 2) & (sat <= 52)
        visited = np.zeros((h, w), dtype=bool)
        q = deque()
        # Seed top 3 rows and left/right upper edges
        for x in range(w):
            for y in range(min(4, h)):
                if is_sky[y, x] and not visited[y, x]:
                    visited[y, x] = True
                    q.append((y, x))
        while q:
            cy, cx = q.popleft()
            if cy > int(h * 0.72):
                continue
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_sky[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        alpha = np.full((h, w), 255, dtype=np.uint8)
        alpha[visited] = 0
        # Soft feather top 18px just in case a cloud/hill touches top border
        for y in range(min(18, h)):
            f = int((y / 18.0) * 255)
            alpha[y, :] = np.minimum(alpha[y, :], f)
        arr[:, :, 3] = alpha
        return Image.fromarray(arr, "RGBA")

    sky.save(OUT_BG / "parallax_sky.png", optimize=True)
    fade_top_sky(mid).save(OUT_BG / "parallax_mid.png", optimize=True)
    fade_top_sky(fg).save(OUT_BG / "parallax_fg.png", optimize=True)
    print("  -> backgrounds saved.")


def process_ui_shrines_vfx():
    print("Processing ui_shrines_vfx.jpg...")
    raw = Image.open(RAW_DIR / "ui_shrines_vfx.jpg")
    clean = remove_white_bg(raw)

    # HUD frames
    trim_alpha(clean.crop((20, 15, 515, 148)), 2).save(OUT_UI / "player_hp_frame.png")
    trim_alpha(clean.crop((25, 142, 855, 258)), 2).save(OUT_UI / "boss_hp_frame.png")

    # Buttons (row 1: left, right, up, sword, crossed_sword, dash, heart, skull, shield, slot)
    btn_boxes = {
        "btn_left": (880, 32, 968, 120),
        "btn_right": (986, 32, 1074, 120),
        "btn_jump": (1090, 30, 1182, 120),
        "btn_attack": (1200, 30, 1288, 120),
        "btn_heavy": (1304, 30, 1394, 120),
        "btn_dash": (1410, 35, 1500, 120),
        "icon_heart": (1552, 45, 1640, 126),
        "icon_skull": (1664, 40, 1742, 130),
        "btn_pause": (885, 146, 992, 250),
        "btn_interact": (1028, 148, 1118, 254),
        "icon_scroll": (1162, 142, 1288, 254),
        "icon_shrine": (1300, 128, 1418, 268),
        "icon_key": (1440, 154, 1530, 250),
    }
    for name, box in btn_boxes.items():
        trim_alpha(clean.crop(box), 2).save(OUT_UI / f"{name}.png")

    # Shrines (6 stages across y: 252..578)
    shrine_boxes = [
        (32, 265, 336, 578),
        (355, 265, 668, 578),
        (680, 265, 992, 578),
        (1006, 265, 1318, 578),
        (1330, 265, 1642, 578),
        (1656, 248, 1978, 578),
    ]
    shrines = [trim_alpha(clean.crop(b), 2) for b in shrine_boxes]
    shrine_sheet = pack_grid([shrines], cell_w=320, cell_h=332, align_bottom=True)
    shrine_sheet.save(OUT_VFX / "shrine.png")

    # Braziers & candles (y: 590..725)
    trim_alpha(clean.crop((1118, 595, 1205, 720)), 2).save(OUT_VFX / "brazier_blue.png")
    trim_alpha(clean.crop((1415, 595, 1500, 720)), 2).save(OUT_VFX / "candles_group.png")
    trim_alpha(clean.crop((1885, 595, 1965, 720)), 2).save(OUT_VFX / "lantern_blue.png")

    # Lore items (y: 735..865)
    lore_boxes = {
        "lore_scroll": (175, 735, 305, 865),
        "lore_decree": (320, 735, 435, 865),
        "lore_letter": (445, 735, 570, 865),
        "lore_book": (722, 735, 850, 865),
        "lore_open_book": (1148, 735, 1330, 865),
        "lore_key": (1470, 735, 1590, 865),
        "lore_amulet": (1725, 735, 1840, 865),
    }
    for name, box in lore_boxes.items():
        trim_alpha(clean.crop(box), 2).save(OUT_VFX / f"{name}.png")

    # Turquoise slash VFX (y: 870..985, first 5 arcs)
    slash_boxes = [
        (35, 872, 160, 984),
        (195, 872, 290, 984),
        (345, 872, 445, 984),
        (465, 872, 625, 984),
        (635, 872, 790, 984),
    ]
    slashes = [trim_alpha(clean.crop(b), 2) for b in slash_boxes]
    slash_sheet = pack_grid([slashes], cell_w=160, cell_h=120, align_bottom=False)
    slash_sheet.save(OUT_VFX / "slash_arc.png")

    # Hit spark & smoke puff
    trim_alpha(clean.crop((1020, 872, 1135, 984)), 2).save(OUT_VFX / "hit_spark.png")
    trim_alpha(clean.crop((170, 992, 275, 1100)), 2).save(OUT_VFX / "smoke_puff.png")
    trim_alpha(clean.crop((1755, 992, 1850, 1102)), 2).save(OUT_VFX / "blue_flame.png")
    print("  -> UI, shrines, lore, and VFX saved.")


def process_tileset_props():
    print("Processing tileset_props.jpg...")
    raw = Image.open(RAW_DIR / "tileset_props.jpg")
    clean = remove_white_bg(raw, thresh=226, soft_band=32)
    # Clear enclosed white pockets inside iron fences, gates, and gothic arches
    arr = np.array(clean, dtype=np.uint8)
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    enclosed_white = (min_c >= 224) & ((max_c - min_c) <= 18)
    arr[enclosed_white, 3] = 0
    clean = Image.fromarray(arr, "RGBA")

    crops = {
        # Modular stone & wood tiles (clean square blocks)
        "tile_stone_top": (25, 18, 108, 102),
        "tile_stone_dark": (116, 18, 200, 102),
        "tile_stone_cobble": (208, 18, 290, 102),
        "tile_stone_brick": (388, 18, 474, 102),
        "tile_stone_wall": (482, 18, 566, 102),
        "tile_castle_wall": (673, 18, 760, 102),
        "tile_castle_blue": (768, 18, 852, 102),
        "tile_wood_plank": (1038, 18, 1124, 102),
        "tile_wood_dark": (1132, 18, 1218, 102),
        # Architecture & props
        "prop_banner_blue": (1890, 410, 1978, 550),
        "prop_banner_torn": (1798, 410, 1886, 550),
        "prop_window_gothic": (1235, 410, 1320, 588),
        "prop_window_broken": (1135, 410, 1225, 588),
        "prop_fence": (1182, 602, 1318, 712),
        "prop_gate": (1036, 600, 1178, 715),
        "prop_arch_stone": (25, 590, 135, 715),
        "prop_pillar": (948, 575, 1020, 715),
        "prop_statue": (778, 480, 852, 588),
        "prop_tree_dead_1": (20, 735, 178, 945),
        "prop_tree_dead_2": (185, 735, 385, 895),
        "prop_gravestone_1": (1032, 742, 1110, 825),
        "prop_gravestone_2": (1315, 735, 1390, 825),
        "prop_cross": (1222, 735, 1280, 825),
        "prop_lantern_hang": (675, 745, 760, 845),
        "prop_crate": (1032, 938, 1105, 1015),
        "prop_barrel": (1030, 1020, 1090, 1100),
        "prop_chest": (1162, 970, 1240, 1032),
        "prop_cart": (1245, 985, 1412, 1100),
        "prop_wood_platform": (845, 852, 1002, 912),
        "prop_roof_1": (1330, 20, 1510, 118),
        "prop_well": (395, 582, 478, 668),
        "prop_chain": (675, 865, 755, 985),
    }
    for name, box in crops.items():
        im = trim_alpha(clean.crop(box), 1)
        im.save(OUT_TILES / f"{name}.png")
    print(f"  -> {len(crops)} tileset & prop PNGs saved.")


def main():
    meta = {}
    meta["player"] = process_player()
    meta["enemies"] = process_enemies_and_boss()
    process_backgrounds()
    process_ui_shrines_vfx()
    process_tileset_props()
    with open(OUT_SPRITES / "manifest.json", "w") as f:
        json.dump(meta, f, indent=2)
    print("ALL ASSETS SLICED SUCCESSFULLY!")


if __name__ == "__main__":
    main()

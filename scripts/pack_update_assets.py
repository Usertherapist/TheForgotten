#!/usr/bin/env python3
from __future__ import annotations
"""
Asset preparation pipeline for THE FORGOTTEN (Major Update).
Packs all newly supplied assets from The_Forgoten.zip and the_forgotten_sprites_update.zip:
  - 3 Visual Maps: forest_map.png, castle_map.png, boss_arena_map.png
  - New 8-frame Gothic Shrine Awakening spritesheet (white bg removed)
  - Garshasp (Sword in Back + Sword in Hand + Put_Sword_out + Put_Sword_in), right-facing (south-east)
  - Iron Warden (Idle, Walking, Kick, Punch, Death), right-facing (south-east)
  - Forsaken Guard (Idle, Walk, Attack, Hit, Death)
  - Golden Knight (Idle, Walk, Attack, Hit, Death — using updated sprites from zip2)
  - The Bound (Idle, Move, Attack, Hit, Death — using updated sprites from zip2)
"""

from collections import deque
from pathlib import Path
import json
import shutil
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
EXTRACT = Path("/Users/mohammadhosein/.gemini/antigravity/brain/3140e916-431a-421f-b3a2-0168a5272c95/scratch/update_extract")
Z1 = EXTRACT / "zip1" / "The Forgoten"
Z2 = EXTRACT / "zip2"

OUT_MAPS = ROOT / "public" / "assets" / "maps"
OUT_SPRITES = ROOT / "public" / "assets" / "sprites"
OUT_VFX = ROOT / "public" / "assets" / "vfx"

for d in (OUT_MAPS, OUT_SPRITES, OUT_VFX):
    d.mkdir(parents=True, exist_ok=True)


def remove_white_bg_flood(img: Image.Image, thresh: int = 235) -> Image.Image:
    """Border flood-fill white background removal for the Gothic Shrine sheet."""
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0].astype(np.int16), arr[:, :, 1].astype(np.int16), arr[:, :, 2].astype(np.int16)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    is_bg = (min_c >= thresh) & ((max_c - min_c) <= 24)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = arr[:, :, 3].copy()
    alpha[visited] = 0
    arr[:, :, 3] = alpha
    return Image.fromarray(arr)


def pack_frames_horizontal(frames: list[Image.Image], cell_w: int, cell_h: int) -> Image.Image:
    """Pack a list of RGBA frames into a single horizontal strip, trimmed & bottom-center aligned (0px foot gap)."""
    sheet = Image.new("RGBA", (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    for idx, f in enumerate(frames):
        im = f.convert("RGBA")
        # Trim transparent borders so feet sit flush on y = cell_h (zero floating gap!)
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        # If larger than cell, fit proportionally preserving crisp pixels
        if im.width > cell_w or im.height > cell_h:
            scale = min(cell_w / im.width, cell_h / im.height)
            im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.NEAREST)
        dx = idx * cell_w + (cell_w - im.width) // 2
        dy = cell_h - im.height
        sheet.paste(im, (dx, max(0, dy)), im)
    return sheet


def slice_equal_strip(path: Path, count: int, out_w: int, out_h: int) -> Image.Image:
    """Slice a horizontal sprite strip into `count` equal frames, trim & center-bottom pack."""
    im = Image.open(path).convert("RGBA")
    fw = im.width / count
    frames = []
    for i in range(count):
        x0 = int(round(i * fw))
        x1 = int(round((i + 1) * fw))
        crop = im.crop((x0, 0, x1, im.height))
        bbox = crop.getbbox()
        if bbox:
            # Keep vertical alignment relative to full height if consistent, else trim
            crop = crop.crop((bbox[0], bbox[1], bbox[2], bbox[3]))
        frames.append(crop)
    return pack_frames_horizontal(frames, out_w, out_h)


def copy_maps():
    print("Copying 3 visual maps...")
    shutil.copy2(Z1 / "Arena/PNG/Forest.png", OUT_MAPS / "forest_map.png")
    shutil.copy2(Z1 / "Arena/PNG/Castel.png", OUT_MAPS / "castle_map.png")
    shutil.copy2(Z1 / "Arena/PNG/Boss arena.png", OUT_MAPS / "boss_arena_map.png")
    print("  -> forest_map.png, castle_map.png, boss_arena_map.png saved.")


def process_shrine():
    print("Processing Gothic Shrine Awakening (8 frames)...")
    raw = Image.open(Z1 / "Asset/Gothic Shrine Awakening Pixel Animation.png").convert("RGBA")
    # 4 columns x 2 rows on 1536x1024 -> 384x512 per cell
    cw, ch = raw.width // 4, raw.height // 2
    frames = []
    for row in range(2):
        for col in range(4):
            cell = raw.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
            clean = remove_white_bg_flood(cell, thresh=232)
            bbox = clean.getbbox()
            if bbox:
                clean = clean.crop(bbox)
            frames.append(clean)
    # Pack into 8-frame horizontal sheet (220x260 per frame, crisp & lightweight)
    sheet = pack_frames_horizontal(frames, 220, 260)
    sheet.save(OUT_VFX / "gothic_shrine.png", optimize=True)
    print(f"  -> gothic_shrine.png saved ({sheet.size}, 8 frames of 220x260)")


def process_garshasp():
    print("Processing Garshasp (Sword in Back & Sword in Hand, south-east right-facing)...")
    base = Z1 / "Charecters" / "Garshasp"
    anims = {
        # State 1: Sword on Back
        "garshasp_back_idle": base / "Sword in Back/Idle/south-east",
        "garshasp_back_run": base / "Sword in Back/Running/south-east",
        "garshasp_back_jump": base / "Sword in Back/Jumping/south-east",
        "garshasp_back_slide": base / "Sword in Back/Slide/south-east",
        "garshasp_back_hit": base / "Sword in Back/Hit/south-east",
        "garshasp_back_death": base / "Sword in Back/Death/south-east",
        # State 2: Sword in Hand
        "garshasp_hand_idle": base / "Sword in Hand/Idle/south-east",
        "garshasp_hand_run": base / "Sword in Hand/Running/south-east",
        "garshasp_hand_jump": base / "Sword in Hand/Jumping/south-east",
        "garshasp_hand_slide": base / "Sword in Hand/Slide/south-east",
        "garshasp_hand_hit": base / "Sword in Hand/Hit/south-east",
        "garshasp_hand_death": base / "Sword in Hand/Death/south-east",
        "garshasp_combo_1": base / "Sword in Hand/Combo_1/south-east",
        "garshasp_combo_2": base / "Sword in Hand/Combo_2/south-east",
        # Transitions
        "garshasp_draw": base / "Sword in Hand/Put_Sword_out/south-east",
        "garshasp_sheathe": base / "Sword in Hand/Put_Sword_in/south-east",
    }
    meta = {}
    for key, folder in anims.items():
        files = sorted(folder.glob("frame_*.png"))
        frames = [Image.open(f).convert("RGBA") for f in files]
        sheet = pack_frames_horizontal(frames, 96, 96)
        sheet.save(OUT_SPRITES / f"{key}.png", optimize=True)
        meta[key] = {"frames": len(frames), "frameW": 96, "frameH": 96}
    print(f"  -> {len(anims)} Garshasp sheets packed (96x96 per frame).")
    return meta


def process_iron_warden():
    print("Processing Iron Warden Boss (south-east right-facing)...")
    base = Z1 / "Charecters" / "Iron warden"
    anims = {
        "warden_idle": base / "Idle/south-east",
        "warden_walk": base / "Walking/south-east",
        "warden_kick": base / "Kick/south-east",
        "warden_punch": base / "Punch/south-east",
        "warden_death": base / "Death/south-east",
    }
    meta = {}
    for key, folder in anims.items():
        files = sorted(folder.glob("frame_*.png"))
        frames = [Image.open(f).convert("RGBA") for f in files]
        sheet = pack_frames_horizontal(frames, 96, 96)
        sheet.save(OUT_SPRITES / f"{key}.png", optimize=True)
        meta[key] = {"frames": len(frames), "frameW": 96, "frameH": 96}
    print(f"  -> {len(anims)} Iron Warden sheets packed (96x96 per frame).")
    return meta


def process_enemies():
    print("Processing Forsaken Guard, Golden Knight, and The Bound...")
    fg = Z1 / "Charecters" / "Forsaken Guard"
    gk = Z1 / "Charecters" / "Golden Knight"

    # Forsaken Guard (all native transparent PNG strips in zip1)
    # Inspect dimensions: Idel 512x64 (8f x 64), Walk 512x64 (8f x 64), Hit 768x64 (12f x 64), Attack 1152x96 (12f x 96), Death 1152x96 (12f x 96)
    strips = [
        # Forsaken Guard
        ("fg_idle", fg / "Idel.png", 8, 96, 96),
        ("fg_walk", fg / "Walk.png", 8, 96, 96),
        ("fg_attack", fg / "Attack.png", 12, 96, 96),
        ("fg_hit", fg / "Hit.png", 12, 96, 96),
        ("fg_death", fg / "Death.png", 12, 96, 96),
        # Golden Knight (zip1 idle/walk/death + zip2 updated attack 6f & hit 4f)
        ("gk_idle", gk / "Idel.png", 8, 96, 96),
        ("gk_walk", gk / "Walk.png", 8, 96, 96),
        ("gk_attack", Z2 / "golden_knight_attack_6f_96x96.png", 6, 96, 96),
        ("gk_hit", Z2 / "golden_knight_hit_4f_96x96.png", 4, 96, 96),
        ("gk_death", gk / "Death.png", 12, 96, 96),
        # The Bound (all 5 updated sprites from zip2)
        ("bound_idle", Z2 / "the_bound_idle_6f_64x64.png", 6, 80, 80),
        ("bound_move", Z2 / "the_bound_move_8f_64x64.png", 8, 80, 80),
        ("bound_attack", Z2 / "the_bound_attack_6f_64x64.png", 6, 80, 80),
        ("bound_hit", Z2 / "the_bound_hit_4f_64x64.png", 4, 80, 80),
        ("bound_death", Z2 / "the_bound_death_8f_64x64.png", 8, 80, 80),
    ]
    meta = {}
    for key, src, count, fw, fh in strips:
        sheet = slice_equal_strip(src, count, fw, fh)
        sheet.save(OUT_SPRITES / f"{key}.png", optimize=True)
        meta[key] = {"frames": count, "frameW": fw, "frameH": fh}
    print(f"  -> {len(strips)} enemy sprite sheets normalized & packed.")
    return meta


def main():
    copy_maps()
    process_shrine()
    meta = {
        "garshasp": process_garshasp(),
        "warden": process_iron_warden(),
        "enemies": process_enemies(),
    }
    # Remove deprecated Hollow sprite if present
    old_hollow = OUT_SPRITES / "hollow.png"
    if old_hollow.exists():
        old_hollow.unlink()
    with open(OUT_SPRITES / "update_manifest.json", "w") as f:
        json.dump(meta, f, indent=2)
    print("ALL UPDATE ASSETS PACKED SUCCESSFULLY!")


if __name__ == "__main__":
    main()

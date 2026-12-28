#!/usr/bin/env python3
"""
Generate ArtMaru AppIcon (.png, .icns, .ico) and ProjectIcon (with 'proj' badge bottom-right).
Usage: python3 scripts/generate_icons.py <source_1024.png>
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)


def round_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def make_app_icon(src_path: Path) -> Image.Image:
    img = Image.open(src_path).convert("RGBA")
    if img.size != (1024, 1024):
        img = img.resize((1024, 1024), Image.Resampling.LANCZOS)
    # Preserve existing alpha if source already has transparent rounded corners
    w, h = img.size
    corners_transparent = all(
        img.getpixel(pt)[3] == 0 for pt in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))
    )
    if corners_transparent:
        out = img
    else:
        out = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
        mask = round_mask(1024, 224)
        out.paste(img, (0, 0), mask)
    out.save(ASSETS / "app_icon_1024.png", "PNG")
    # Also update in-app UI icon
    ui_icon = ROOT / "src" / "assets" / "app-icon.png"
    ui_icon.parent.mkdir(parents=True, exist_ok=True)
    out.resize((128, 128), Image.Resampling.LANCZOS).save(ui_icon, "PNG")
    return out


def make_project_icon(app_icon: Image.Image) -> Image.Image:
    proj = app_icon.copy()
    overlay = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Bottom-right rounded pill badge matching mac-screenshot (Dami) style: dark fill, crisp white border, bold "proj"
    bx0, by0, bx1, by1 = 510, 745, 985, 975
    badge_radius = 64
    # Subtle drop shadow
    draw.rounded_rectangle(
        (bx0, by0 + 10, bx1, by1 + 10),
        radius=badge_radius,
        fill=(0, 0, 0, 140),
    )
    # White outer border + deep charcoal pill
    draw.rounded_rectangle(
        (bx0, by0, bx1, by1),
        radius=badge_radius,
        fill=(32, 26, 40, 250),
        outline=(255, 255, 255, 255),
        width=18,
    )

    font = None
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",
        "/System/Library/Fonts/SFNSRounded.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        str(ROOT / "Fonts" / "PretendardVariable.ttf"),
        str(ROOT / "Fonts" / "GmarketSansTTFBold.ttf"),
    ]
    for c in candidates:
        if os.path.exists(c):
            try:
                font = ImageFont.truetype(c, 152)
                break
            except Exception:
                continue
    if font is None:
        font = ImageFont.load_default()

    text = "proj"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (bx0 + bx1 - tw) // 2 - bbox[0]
    ty = (by0 + by1 - th) // 2 - bbox[1] - 4
    draw.text((tx, ty), text, font=font, fill=(255, 255, 255, 255))

    combined = Image.alpha_composite(proj, overlay)
    combined.save(ASSETS / "project_icon_1024.png", "PNG")
    return combined


def make_icns(img: Image.Image, out_icns: Path) -> None:
    iconset = out_icns.with_suffix(".iconset")
    if iconset.exists():
        shutil.rmtree(iconset)
    iconset.mkdir(parents=True)
    sizes = [16, 32, 128, 256, 512]
    for s in sizes:
        img.resize((s, s), Image.Resampling.LANCZOS).save(iconset / f"icon_{s}x{s}.png")
        img.resize((s * 2, s * 2), Image.Resampling.LANCZOS).save(iconset / f"icon_{s}x{s}@2x.png")
    if shutil.which("iconutil"):
        subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(out_icns)], check=True)
    shutil.rmtree(iconset, ignore_errors=True)


def make_ico(img: Image.Image, out_ico: Path) -> None:
    img.save(
        out_ico,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )


def main():
    if len(sys.argv) < 2:
        print("Usage: generate_icons.py <source_1024.png>", file=sys.stderr)
        sys.exit(1)
    src = Path(sys.argv[1]).expanduser().resolve()
    app_icon = make_app_icon(src)
    proj_icon = make_project_icon(app_icon)
    make_icns(app_icon, ASSETS / "AppIcon.icns")
    make_icns(proj_icon, ASSETS / "ProjectIcon.icns")
    make_ico(app_icon, ASSETS / "AppIcon.ico")
    make_ico(proj_icon, ASSETS / "ProjectIcon.ico")
    print(f"Generated icons in {ASSETS}")


if __name__ == "__main__":
    main()

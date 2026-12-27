#!/usr/bin/env python3
"""
Generate:
1. macOS Retina DMG background (Light mode, Korean name first: "아트마루  ArtMaru")
2. Windows NSIS installer bitmaps (2x crisp resolution with exact NSIS aspect ratios
   164:314 and 150:57, Korean app name "아트마루", 1:1 square icon).
"""

import os
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "installer"
ICON_PATH = ROOT / "assets" / "app_icon_1024.png"
FONTS_DIR = ROOT / "Fonts"


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for name in candidates:
        p = FONTS_DIR / name
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    for sys_font in [
        "/System/Library/Fonts/AppleSDGothicNeo.ttc",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ]:
        if os.path.isfile(sys_font):
            try:
                return ImageFont.truetype(sys_font, size)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_vertical_gradient(
    w: int, h: int, top_rgb: tuple[int, int, int], bot_rgb: tuple[int, int, int]
) -> Image.Image:
    img = Image.new("RGBA", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b, 255)
    return img


def add_radial_glow(
    base: Image.Image,
    cx: float,
    cy: float,
    radius: float,
    color: tuple[int, int, int],
    max_alpha: int,
) -> None:
    w, h = base.size
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    steps = 36
    for i in range(steps, 0, -1):
        frac = i / steps
        r = radius * frac
        alpha = int(max_alpha * ((1.0 - frac) ** 1.8) * 0.22)
        if alpha <= 0:
            continue
        draw.ellipse(
            [cx - r, cy - r, cx + r, cy + r],
            fill=(color[0], color[1], color[2], alpha),
        )
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=max(2, int(radius * 0.08))))
    base.alpha_composite(overlay)


def paste_square_icon_with_shadow(
    base: Image.Image,
    icon: Image.Image,
    x: int,
    y: int,
    size: int,
    shadow_alpha: int = 100,
) -> None:
    # Always preserve exact 1:1 square aspect ratio
    resized = icon.resize((size, size), Image.Resampling.LANCZOS)

    pad = max(8, size // 5)
    shadow = Image.new("RGBA", (size + pad * 2, size + pad * 2), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    radius = max(6, int(size * 0.22))
    sdraw.rounded_rectangle(
        [pad, pad + max(2, size // 24), pad + size, pad + size + max(2, size // 24)],
        radius=radius,
        fill=(15, 23, 42, shadow_alpha),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=max(3, size // 12)))
    base.alpha_composite(shadow, (x - pad, y - pad))
    base.alpha_composite(resized, (x, y))


def generate_dmg_bg(scale: int) -> Image.Image:
    # Logical Finder window size: 660 x 420 (Light Mode)
    w, h = 660 * scale, 420 * scale
    img = draw_vertical_gradient(w, h, (248, 250, 252), (236, 241, 248))

    # Soft pastel ambient glows
    add_radial_glow(img, w * 0.24, h * 0.12, w * 0.44, (239, 68, 68), 65)
    add_radial_glow(img, w * 0.80, h * 0.88, w * 0.40, (59, 130, 246), 60)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)

    # Subtle dot grid in light mode
    step = 24 * scale
    for gx in range(step, w, step):
        for gy in range(step, h, step):
            odraw.ellipse(
                [gx - scale, gy - scale, gx + scale, gy + scale],
                fill=(15, 23, 42, 16),
            )

    # Top crimson accent bar
    odraw.rectangle([0, 0, w, 3 * scale], fill=(230, 46, 45, 240))

    # Two crisp white frosted drop-zone cards with soft shadow
    card_w = 176 * scale
    card_h = 176 * scale
    cy = 228 * scale
    for cx in (185 * scale, 475 * scale):
        x0 = int(cx - card_w / 2)
        y0 = int(cy - card_h / 2)
        x1 = int(cx + card_w / 2)
        y1 = int(cy + card_h / 2)
        # Soft card shadow
        shadow_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(shadow_layer)
        sdraw.rounded_rectangle(
            [x0, y0 + 4 * scale, x1, y1 + 4 * scale],
            radius=20 * scale,
            fill=(15, 23, 42, 22),
        )
        shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=8 * scale))
        img.alpha_composite(shadow_layer)

        odraw.rounded_rectangle(
            [x0, y0, x1, y1],
            radius=20 * scale,
            fill=(255, 255, 255, 225),
            outline=(203, 213, 225, 220),
            width=max(1, scale),
        )

    # Modern crimson arrow pill in center (x: 294..366, y: 222)
    ay = 222 * scale
    ax0 = 296 * scale
    ax1 = 362 * scale
    odraw.rounded_rectangle(
        [ax0 - 10 * scale, ay - 20 * scale, ax1 + 10 * scale, ay + 20 * scale],
        radius=20 * scale,
        fill=(230, 46, 45, 24),
        outline=(230, 46, 45, 110),
        width=max(1, scale),
    )
    shaft_w = 4 * scale
    odraw.rounded_rectangle(
        [ax0 + 6 * scale, ay - shaft_w // 2, ax1 - 12 * scale, ay + shaft_w // 2],
        radius=2 * scale,
        fill=(220, 38, 38, 255),
    )
    head = [
        (ax1 - 14 * scale, ay - 10 * scale),
        (ax1 - 2 * scale, ay),
        (ax1 - 14 * scale, ay + 10 * scale),
    ]
    odraw.polygon(head, fill=(220, 38, 38, 255))

    # Typography
    font_title_kr = load_font(["GmarketSansTTFBold.ttf", "PretendardVariable.ttf"], 26 * scale)
    font_title_en = load_font(["GmarketSansTTFMedium.ttf", "PretendardVariable.ttf"], 22 * scale)
    font_sub = load_font(["PretendardVariable.ttf", "GmarketSansTTFMedium.ttf"], 12 * scale)
    font_hint = load_font(["PretendardVariable.ttf", "GmarketSansTTFMedium.ttf"], 12 * scale)

    hint_text = "아트마루 아이콘을 Applications 폴더로 드래그하여 설치하세요"
    hw = odraw.textlength(hint_text, font=font_hint)
    pill_pad_x = 18 * scale
    pill_h = 30 * scale
    px0 = int((w - hw) / 2 - pill_pad_x)
    px1 = int((w + hw) / 2 + pill_pad_x)
    py0 = 354 * scale
    odraw.rounded_rectangle(
        [px0, py0, px1, py0 + pill_h],
        radius=15 * scale,
        fill=(255, 255, 255, 220),
        outline=(203, 213, 225, 210),
        width=max(1, scale),
    )

    img.alpha_composite(overlay)
    draw = ImageDraw.Draw(img)

    # Top title: Korean FIRST (left: 아트마루, right: ArtMaru)
    kr_text = "아트마루"
    en_text = "ArtMaru"
    gap = 10 * scale
    kr_w = draw.textlength(kr_text, font=font_title_kr)
    en_w = draw.textlength(en_text, font=font_title_en)
    total_w = kr_w + gap + en_w
    start_x = (w - total_w) / 2

    draw.text((start_x, 34 * scale), kr_text, font=font_title_kr, fill=(15, 23, 42, 255))
    draw.text((start_x + kr_w + gap, 37 * scale), en_text, font=font_title_en, fill=(100, 116, 139, 255))

    sub_text = "유튜브 배너 제작 스튜디오  ·  2560 × 1440"
    sw = draw.textlength(sub_text, font=font_sub)
    draw.text(((w - sw) / 2, 70 * scale), sub_text, font=font_sub, fill=(71, 85, 105, 255))

    draw.text(((w - hw) / 2, py0 + 7 * scale), hint_text, font=font_hint, fill=(30, 41, 59, 255))

    return img.convert("RGB")


def generate_nsis_sidebar(icon: Image.Image) -> Image.Image:
    # Exact NSIS 164:314 aspect ratio at crisp 2x (328 x 628) — used with
    # MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH AspectFitHeight so it NEVER squashes
    # on any Windows DPI or Korean dialog font scaling!
    S = 2
    w, h = 164 * S, 314 * S
    img = draw_vertical_gradient(w, h, (15, 18, 26), (26, 30, 44))

    add_radial_glow(img, w * 0.5, h * 0.26, w * 0.85, (230, 46, 45), 165)
    add_radial_glow(img, w * 0.5, h * 0.85, w * 0.7, (59, 130, 246), 115)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)

    # Top crimson accent bar
    odraw.rectangle([0, 0, w, 4 * S], fill=(230, 46, 45, 255))

    # Decorative 16:9 safe-zone frame
    fx0, fy0, fx1, fy1 = 18 * S, 224 * S, w - 18 * S, 286 * S
    odraw.rounded_rectangle(
        [fx0, fy0, fx1, fy1],
        radius=6 * S,
        fill=(255, 255, 255, 16),
        outline=(255, 255, 255, 44),
        width=S,
    )
    by0 = fy0 + int((fy1 - fy0) * 0.32)
    by1 = fy0 + int((fy1 - fy0) * 0.68)
    odraw.rectangle([fx0 + 2 * S, by0, fx1 - 2 * S, by1], fill=(230, 46, 45, 42))
    mx0 = fx0 + int((fx1 - fx0) * 0.18)
    mx1 = fx1 - int((fx1 - fx0) * 0.18)
    odraw.rectangle([mx0, by0, mx1, by1], fill=(230, 46, 45, 58), outline=(248, 113, 113, 190), width=S)

    img.alpha_composite(overlay)
    draw = ImageDraw.Draw(img)

    # 1:1 Square App Icon (88 x 88 logical px -> 176 x 176 at 2x)
    icon_size = 88 * S
    ix = (w - icon_size) // 2
    iy = 36 * S
    paste_square_icon_with_shadow(img, icon, ix, iy, icon_size, shadow_alpha=150)

    # Korean App Name
    font_brand = load_font(["GmarketSansTTFBold.ttf", "PretendardVariable.ttf"], 20 * S)
    font_sub_en = load_font(["PretendardVariable.ttf", "GmarketSansTTFMedium.ttf"], 11 * S)
    font_sub = load_font(["PretendardVariable.ttf"], 10 * S)
    font_ver = load_font(["PretendardVariable.ttf"], 9 * S)

    t1 = "아트마루"
    w1 = draw.textlength(t1, font=font_brand)
    draw.text(((w - w1) / 2, 138 * S), t1, font=font_brand, fill=(248, 250, 252, 255))

    t2 = "유튜브 배너 스튜디오"
    w2 = draw.textlength(t2, font=font_sub_en)
    draw.text(((w - w2) / 2, 166 * S), t2, font=font_sub_en, fill=(248, 113, 113, 255))

    t3 = "YouTube Banner Maker"
    w3 = draw.textlength(t3, font=font_sub)
    draw.text(((w - w3) / 2, 188 * S), t3, font=font_sub, fill=(148, 163, 184, 240))

    t4 = "2560 × 1440"
    w4 = draw.textlength(t4, font=font_ver)
    draw.text(((w - w4) / 2, 249 * S), t4, font=font_ver, fill=(226, 232, 240, 235))

    t5 = "v1.0.0"
    w5 = draw.textlength(t5, font=font_ver)
    draw.text(((w - w5) / 2, 294 * S), t5, font=font_ver, fill=(100, 116, 139, 230))

    return img.convert("RGB")


def generate_nsis_header(icon: Image.Image) -> Image.Image:
    # Exact NSIS 150:57 aspect ratio at crisp 2x (300 x 114) — used with
    # MUI_HEADERIMAGE_BITMAP_STRETCH AspectFitHeight for crisp, unstretched rendering
    S = 2
    w, h = 150 * S, 57 * S
    img = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Subtle bottom accent divider
    draw.rectangle([0, h - 2 * S, w, h], fill=(230, 46, 45, 230))

    # 1:1 Square App Icon on the right
    icon_size = 38 * S
    ix = w - icon_size - 10 * S
    iy = (h - icon_size) // 2 - S
    paste_square_icon_with_shadow(img, icon, ix, iy, icon_size, shadow_alpha=65)

    # Korean brand text on the left of the icon
    font_brand = load_font(["GmarketSansTTFBold.ttf", "PretendardVariable.ttf"], 14 * S)
    font_sub = load_font(["PretendardVariable.ttf"], 9 * S)

    t1 = "아트마루"
    w1 = draw.textlength(t1, font=font_brand)
    draw.text((ix - w1 - 10 * S, 12 * S), t1, font=font_brand, fill=(15, 23, 42, 255))

    t2 = "유튜브 배너 스튜디오"
    w2 = draw.textlength(t2, font=font_sub)
    draw.text((ix - w2 - 10 * S, 31 * S), t2, font=font_sub, fill=(100, 116, 139, 255))

    return img.convert("RGB")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    icon = Image.open(ICON_PATH).convert("RGBA")

    # 1. macOS DMG backgrounds (Light mode, Korean first)
    dmg_1x = generate_dmg_bg(1)
    dmg_2x = generate_dmg_bg(2)
    p1 = OUT_DIR / "dmg-bg-1x.png"
    p2 = OUT_DIR / "dmg-bg-2x.png"
    dmg_1x.save(p1, dpi=(72, 72))
    dmg_2x.save(p2, dpi=(144, 144))

    tiff_path = OUT_DIR / "dmg-bg.tiff"
    if subprocess.run(["which", "tiffutil"], capture_output=True).returncode == 0:
        subprocess.run(
            ["tiffutil", "-cathidpicheck", str(p1), str(p2), "-out", str(tiff_path)],
            check=True,
        )
        print(f"Generated: {tiff_path}")

    # 2. Windows NSIS bitmaps (24-bit RGB BMP, 2x HiDPI crisp, exact aspect ratio)
    sidebar = generate_nsis_sidebar(icon)
    sidebar_path = OUT_DIR / "nsis-sidebar.bmp"
    sidebar.save(sidebar_path, format="BMP")
    print(f"Generated: {sidebar_path} ({sidebar.size})")

    header = generate_nsis_header(icon)
    header_path = OUT_DIR / "nsis-header.bmp"
    header.save(header_path, format="BMP")
    print(f"Generated: {header_path} ({header.size})")


if __name__ == "__main__":
    main()

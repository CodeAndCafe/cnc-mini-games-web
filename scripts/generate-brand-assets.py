#!/usr/bin/env python3
"""Deterministic brand asset generator for Code & Cafe Mini-Games.

Syncs the canonical Code & Cafe <coffee-bean> mark geometry and palette from
cnc-blog and integrates a custom sculpted Gamepad emblem nested cleanly in the
bottom-right quadrant (baked 64x64 coordinates, zero SVG masks so Android
VectorDrawable and monochrome themed icons render 1:1).

Generates inside cnc-mini-games-web/public/:
  - brand/logo-mark.svg
  - brand/logo-horizontal.svg
  - brand/logo-monochrome.svg
  - brand/logo-mark-512.png
  - brand/logo-mark-1024.png
  - brand/logo-mark-dark-1024.png
  - icon.png (512x512)
  - apple-icon.png (180x180 dark radial card)
  - favicon.ico (16/32/48 multi-size ICO)
  - icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png

Optionally also updates cnc-mini-games-mobile/src/assets/brand/ when present.
"""

from __future__ import annotations

import math
import pathlib
import shutil
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw

# Optically centered baked 64x64 coordinates (derived 1:1 from cnc-blog logo-mark.svg
# scaled 0.88x, shifted (+0.8, -2.2), with right bracket lower leg cleanly round-capped
# above the sculpted Gamepad emblem).
LEFT_BRACKET = "M 16.2 13.64 L 5.64 25.96 L 16.2 38.28"
RIGHT_BRACKET = "M 41.72 13.64 L 52.28 25.96 L 48.85 29.96"
BEAN_L = (
    "M 33.1 10.45 C 28.01 9.81 24.08 15.81 21.47 23.38 "
    "C 18.87 30.95 18.27 38.1 22.67 40.74 "
    "C 22.56 35.21 24.31 30.13 27.88 25.59 "
    "C 31.44 21.04 33.19 15.97 33.1 10.45 Z"
)
BEAN_R = (
    "M 35.25 11.18 C 39.65 13.82 39.05 20.97 36.45 28.54 "
    "C 33.84 36.11 29.91 42.11 24.82 41.47 "
    "C 24.73 35.95 26.48 30.88 30.04 26.33 "
    "C 33.61 21.79 35.36 16.71 35.25 11.18 Z"
)
GAMEPAD_BODY = (
    "M 41.3 39.6 H 52.3 "
    "C 55.9 39.6 58.6 42.2 59.3 45.9 "
    "L 59.8 50.4 "
    "C 60.2 53.3 58.0 55.8 55.1 55.8 "
    "C 53.3 55.8 51.8 54.8 51.0 53.2 "
    "L 49.8 51.3 H 43.8 L 42.6 53.2 "
    "C 41.8 54.8 40.3 55.8 38.5 55.8 "
    "C 35.6 55.8 33.4 53.3 33.8 50.4 "
    "L 34.3 45.9 "
    "C 35.0 42.2 37.7 39.6 41.3 39.6 Z"
)
DPAD_PATH = "M 41.6 42.8 V 48.4 M 38.8 45.6 H 44.4"
MONO_DPAD = (
    "M 40.7 42.7 H 42.5 V 44.7 H 44.5 V 46.5 "
    "H 42.5 V 48.5 H 40.7 V 46.5 H 38.7 V 44.7 H 40.7 Z"
)
MONO_BTN1 = "M 50.8 45.45 A 1.45 1.45 0 1 0 50.8 48.35 A 1.45 1.45 0 1 0 50.8 45.45 Z"
MONO_BTN2 = "M 54.0 42.85 A 1.45 1.45 0 1 0 54.0 45.75 A 1.45 1.45 0 1 0 54.0 42.85 Z"


def build_logo_mark_svg(mode: str = "adaptive") -> str:
    if mode == "adaptive":
        style_block = """  <style>
    :root {
      --cc-bracket-start: #0f172a;
      --cc-bracket-end: #334155;
      --cc-bean-start: #d98032;
      --cc-bean-end: #8f4212;
      --cc-bean-shade-start: #c46d22;
      --cc-bean-shade-end: #7b360d;
      --cc-game-start: #0071e3;
      --cc-game-end: #059669;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --cc-bracket-start: #f8fafc;
        --cc-bracket-end: #94a3b8;
        --cc-bean-start: #f8c484;
        --cc-bean-end: #d47428;
        --cc-bean-shade-start: #e8aa63;
        --cc-bean-shade-end: #bf621d;
        --cc-game-start: #0ea5e9;
        --cc-game-end: #10b981;
      }
    }
  </style>
"""
        b0 = "var(--brand-bracket-start, var(--cc-bracket-start, #0f172a))"
        b1 = "var(--brand-bracket-end, var(--cc-bracket-end, #334155))"
        bn0 = "var(--brand-bean-start, var(--cc-bean-start, #d98032))"
        bn1 = "var(--brand-bean-end, var(--cc-bean-end, #8f4212))"
        bs0 = "var(--brand-bean-shade-start, var(--cc-bean-shade-start, #c46d22))"
        bs1 = "var(--brand-bean-shade-end, var(--cc-bean-shade-end, #7b360d))"
        g0 = "var(--brand-game-start, var(--cc-game-start, #0071e3))"
        g1 = "var(--brand-game-end, var(--cc-game-end, #059669))"
    elif mode == "dark":
        style_block = ""
        b0, b1 = "#f8fafc", "#94a3b8"
        bn0, bn1 = "#f8c484", "#d47428"
        bs0, bs1 = "#e8aa63", "#bf621d"
        g0, g1 = "#0ea5e9", "#10b981"
    elif mode == "universal":
        # Balanced mid-slate brackets matching cnc-blog static rasters so
        # favicon.ico, icon.png, and Mobile Lynx PNGs read crisply on both
        # light and dark surfaces.
        style_block = ""
        b0, b1 = "#8295b3", "#586884"
        bn0, bn1 = "#e59849", "#b25c16"
        bs0, bs1 = "#d6812e", "#9a4a10"
        g0, g1 = "#0284c7", "#059669"
    else:
        style_block = ""
        b0, b1 = "#0f172a", "#334155"
        bn0, bn1 = "#d98032", "#8f4212"
        bs0, bs1 = "#c46d22", "#7b360d"
        g0, g1 = "#0071e3", "#059669"

    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" '
        'role="img" aria-label="Code &amp; Cafe Mini-Games">\n'
        f"{style_block}"
        "  <defs>\n"
        '    <linearGradient id="cc-mg-bracket" x1="5" y1="14" x2="54" y2="40" gradientUnits="userSpaceOnUse">\n'
        f'      <stop offset="0%" stop-color="{b0}" />\n'
        f'      <stop offset="100%" stop-color="{b1}" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-mg-bean" x1="18" y1="10" x2="40" y2="43" gradientUnits="userSpaceOnUse">\n'
        f'      <stop offset="0%" stop-color="{bn0}" />\n'
        f'      <stop offset="100%" stop-color="{bn1}" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-mg-bean-shade" x1="20" y1="10" x2="40" y2="43" gradientUnits="userSpaceOnUse">\n'
        f'      <stop offset="0%" stop-color="{bs0}" />\n'
        f'      <stop offset="100%" stop-color="{bs1}" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-mg-gamepad" x1="34" y1="40" x2="60" y2="56" gradientUnits="userSpaceOnUse">\n'
        f'      <stop offset="0%" stop-color="{g0}" />\n'
        f'      <stop offset="100%" stop-color="{g1}" />\n'
        "    </linearGradient>\n"
        "  </defs>\n"
        f'  <path d="{LEFT_BRACKET}" stroke="url(#cc-mg-bracket)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'  <path d="{RIGHT_BRACKET}" stroke="url(#cc-mg-bracket)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'  <path d="{BEAN_L}" fill="url(#cc-mg-bean)" />\n'
        f'  <path d="{BEAN_R}" fill="url(#cc-mg-bean-shade)" />\n'
        f'  <path d="{GAMEPAD_BODY}" fill="url(#cc-mg-gamepad)" />\n'
        f'  <path d="{DPAD_PATH}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />\n'
        '  <circle cx="50.8" cy="46.9" r="1.45" fill="#ffffff" />\n'
        '  <circle cx="54" cy="44.3" r="1.45" fill="#ffffff" />\n'
        "</svg>\n"
    )


def build_logo_monochrome_svg() -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" '
        'role="img" aria-label="Code &amp; Cafe Mini-Games">\n'
        f'  <path d="{LEFT_BRACKET}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'  <path d="{RIGHT_BRACKET}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'  <path d="{BEAN_L}" fill="currentColor" />\n'
        f'  <path d="{BEAN_R}" fill="currentColor" />\n'
        f'  <path d="{GAMEPAD_BODY} {MONO_DPAD} {MONO_BTN1} {MONO_BTN2}" fill="currentColor" fill-rule="evenodd" />\n'
        "</svg>\n"
    )


def build_logo_horizontal_svg() -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 248 64" fill="none" '
        'role="img" aria-label="Code &amp; Cafe Mini-Games">\n'
        "  <style>\n"
        "    :root {\n"
        "      --cc-bracket-start: #0f172a;\n"
        "      --cc-bracket-end: #334155;\n"
        "      --cc-bean-start: #d98032;\n"
        "      --cc-bean-end: #8f4212;\n"
        "      --cc-bean-shade-start: #c46d22;\n"
        "      --cc-bean-shade-end: #7b360d;\n"
        "      --cc-game-start: #0071e3;\n"
        "      --cc-game-end: #059669;\n"
        "      --cc-wordmark: #0f172a;\n"
        "      --cc-amp: #a85218;\n"
        "    }\n"
        "    @media (prefers-color-scheme: dark) {\n"
        "      :root {\n"
        "        --cc-bracket-start: #f8fafc;\n"
        "        --cc-bracket-end: #94a3b8;\n"
        "        --cc-bean-start: #f8c484;\n"
        "        --cc-bean-end: #d47428;\n"
        "        --cc-bean-shade-start: #e8aa63;\n"
        "        --cc-bean-shade-end: #bf621d;\n"
        "        --cc-game-start: #0ea5e9;\n"
        "        --cc-game-end: #10b981;\n"
        "        --cc-wordmark: #f8fafc;\n"
        "        --cc-amp: #d9823b;\n"
        "      }\n"
        "    }\n"
        "    .cc-wordmark {\n"
        '      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;\n'
        "      font-size: 25px;\n"
        "      font-weight: 800;\n"
        "      letter-spacing: -0.03em;\n"
        "      fill: var(--color-01, var(--cc-wordmark, #0f172a));\n"
        "    }\n"
        "    .cc-amp {\n"
        "      fill: var(--brand-amp, var(--cc-amp, #a85218));\n"
        "      font-weight: 700;\n"
        "    }\n"
        "    .cc-sub {\n"
        '      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;\n'
        "      font-size: 11px;\n"
        "      font-weight: 800;\n"
        "      letter-spacing: 0.14em;\n"
        "      fill: url(#cc-h-sub);\n"
        "    }\n"
        "  </style>\n"
        "  <defs>\n"
        '    <linearGradient id="cc-h-bracket" x1="5" y1="14" x2="54" y2="40" gradientUnits="userSpaceOnUse">\n'
        '      <stop offset="0%" stop-color="var(--brand-bracket-start, var(--cc-bracket-start, #0f172a))" />\n'
        '      <stop offset="100%" stop-color="var(--brand-bracket-end, var(--cc-bracket-end, #334155))" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-h-bean" x1="18" y1="10" x2="40" y2="43" gradientUnits="userSpaceOnUse">\n'
        '      <stop offset="0%" stop-color="var(--brand-bean-start, var(--cc-bean-start, #d98032))" />\n'
        '      <stop offset="100%" stop-color="var(--brand-bean-end, var(--cc-bean-end, #8f4212))" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-h-bean-shade" x1="20" y1="10" x2="40" y2="43" gradientUnits="userSpaceOnUse">\n'
        '      <stop offset="0%" stop-color="var(--brand-bean-shade-start, var(--cc-bean-shade-start, #c46d22))" />\n'
        '      <stop offset="100%" stop-color="var(--brand-bean-shade-end, var(--cc-bean-shade-end, #7b360d))" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-h-gamepad" x1="34" y1="40" x2="60" y2="56" gradientUnits="userSpaceOnUse">\n'
        '      <stop offset="0%" stop-color="var(--brand-game-start, var(--cc-game-start, #0071e3))" />\n'
        '      <stop offset="100%" stop-color="var(--brand-game-end, var(--cc-game-end, #059669))" />\n'
        "    </linearGradient>\n"
        '    <linearGradient id="cc-h-sub" x1="68" y1="50" x2="180" y2="50" gradientUnits="userSpaceOnUse">\n'
        '      <stop offset="0%" stop-color="var(--brand-game-start, var(--cc-game-start, #0071e3))" />\n'
        '      <stop offset="100%" stop-color="var(--brand-game-end, var(--cc-game-end, #059669))" />\n'
        "    </linearGradient>\n"
        "  </defs>\n"
        '  <g transform="translate(2, 4) scale(0.875)">\n'
        f'    <path d="{LEFT_BRACKET}" stroke="url(#cc-h-bracket)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'    <path d="{RIGHT_BRACKET}" stroke="url(#cc-h-bracket)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />\n'
        f'    <path d="{BEAN_L}" fill="url(#cc-h-bean)" />\n'
        f'    <path d="{BEAN_R}" fill="url(#cc-h-bean-shade)" />\n'
        f'    <path d="{GAMEPAD_BODY}" fill="url(#cc-h-gamepad)" />\n'
        f'    <path d="{DPAD_PATH}" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />\n'
        '    <circle cx="50.8" cy="46.9" r="1.45" fill="#ffffff" />\n'
        '    <circle cx="54" cy="44.3" r="1.45" fill="#ffffff" />\n'
        "  </g>\n"
        '  <text x="66" y="34" class="cc-wordmark">Code <tspan class="cc-amp">&amp;</tspan> Cafe</text>\n'
        '  <text x="67" y="51" class="cc-sub">MINI-GAMES</text>\n'
        "</svg>\n"
    )


def find_browser() -> str:
    candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        shutil.which("google-chrome") or "",
        shutil.which("chromium") or "",
    ]
    for path in candidates:
        if path and pathlib.Path(path).is_file():
            return path
    raise RuntimeError("No Chrome/Edge headless binary found for SVG rasterization")


def rasterize_svg_transparent(svg_markup: str, size: int, browser: str) -> Image.Image:
    """Rasterize SVG cleanly with true alpha transparency using headless Chrome."""
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = pathlib.Path(tmp)
        html_path = tmp_dir / "render.html"
        out_png = tmp_dir / "out.png"
        html = (
            "<!doctype html><html><head><meta charset='utf-8'/>"
            "<style>html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;overflow:hidden;}"
            f"svg{{display:block;width:{size}px;height:{size}px;}}</style>"
            f"</head><body>{svg_markup}</body></html>"
        )
        html_path.write_text(html, encoding="utf-8")
        subprocess.run(
            [
                browser,
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                "--force-device-scale-factor=1",
                "--default-background-color=00000000",
                f"--window-size={size},{size}",
                f"--screenshot={out_png}",
                html_path.as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        with Image.open(out_png) as img:
            rgba = img.convert("RGBA")
            if rgba.size != (size, size):
                rgba = rgba.resize((size, size), Image.Resampling.LANCZOS)
            return rgba.copy()


def render_dark_card(mark_dark: Image.Image, size: int, mark_scale: float) -> Image.Image:
    """Render dark navy radial-lit icon card matching cnc-blog apple-icon / maskable style."""
    canvas = Image.new("RGBA", (size, size), (9, 13, 31, 255))
    px = canvas.load()
    cx = size * 0.28
    cy = size * 0.20
    max_r = size * 0.92
    for y in range(size):
        dy = y - cy
        for x in range(size):
            dx = x - cx
            t = min(1.0, math.hypot(dx, dy) / max_r)
            glow = (1.0 - t) ** 1.7
            r = int(round(9 + 18 * glow))
            g = int(round(13 + 27 * glow))
            b = int(round(31 + 48 * glow))
            px[x, y] = (r, g, b, 255)

    dim = max(1, round(size * mark_scale))
    fg = mark_dark.resize((dim, dim), Image.Resampling.LANCZOS)
    off = (size - dim) // 2
    canvas.alpha_composite(fg, dest=(off, off))
    return canvas


def save_png(img: Image.Image, target: pathlib.Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    img.save(target, format="PNG", optimize=True)


def write_text(path: pathlib.Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8", newline="\n")


def main() -> int:
    script_dir = pathlib.Path(__file__).resolve().parent
    web_root = script_dir.parent
    public_dir = web_root / "public"
    brand_dir = public_dir / "brand"
    icons_dir = public_dir / "icons"
    mobile_brand_dir = web_root.parent / "cnc-mini-games-mobile" / "src" / "assets" / "brand"

    browser = find_browser()

    # 1. Write canonical SVGs
    write_text(brand_dir / "logo-mark.svg", build_logo_mark_svg("adaptive"))
    write_text(brand_dir / "logo-horizontal.svg", build_logo_horizontal_svg())
    write_text(brand_dir / "logo-monochrome.svg", build_logo_monochrome_svg())

    # 2. Rasterize high-res universal (light+dark safe) & dark 1024px transparent marks
    mark_light_1024 = rasterize_svg_transparent(build_logo_mark_svg("universal"), 1024, browser)
    mark_dark_1024 = rasterize_svg_transparent(build_logo_mark_svg("dark"), 1024, browser)

    # Sanity-check true transparency at (0, 0)
    if mark_light_1024.getpixel((0, 0))[3] != 0 or mark_dark_1024.getpixel((0, 0))[3] != 0:
        print("ERROR: Rasterized PNG background is not transparent!", file=sys.stderr)
        return 1

    mark_light_512 = mark_light_1024.resize((512, 512), Image.Resampling.LANCZOS)
    mark_light_192 = mark_light_1024.resize((192, 192), Image.Resampling.LANCZOS)
    mark_light_128 = mark_light_1024.resize((128, 128), Image.Resampling.LANCZOS)

    # 3. Write public/brand/ PNGs
    save_png(mark_light_1024, brand_dir / "logo-mark-1024.png")
    save_png(mark_light_512, brand_dir / "logo-mark-512.png")
    save_png(mark_dark_1024, brand_dir / "logo-mark-dark-1024.png")

    # 4. Write public/ favicon & PWA icons (matching cnc-blog layout)
    save_png(mark_light_512, public_dir / "icon.png")
    save_png(mark_light_192, icons_dir / "icon-192.png")
    save_png(mark_light_512, icons_dir / "icon-512.png")

    apple_180 = render_dark_card(mark_dark_1024, 180, 0.78)
    save_png(apple_180, public_dir / "apple-icon.png")

    maskable_512 = render_dark_card(mark_dark_1024, 512, 0.64)
    save_png(maskable_512, icons_dir / "icon-maskable-512.png")

    # Multi-size favicon.ico (48, 32, 16)
    ico_48 = mark_light_1024.resize((48, 48), Image.Resampling.LANCZOS)
    ico_32 = mark_light_1024.resize((32, 32), Image.Resampling.LANCZOS)
    ico_16 = mark_light_1024.resize((16, 16), Image.Resampling.LANCZOS)
    ico_48.save(
        public_dir / "favicon.ico",
        format="ICO",
        append_images=[ico_32, ico_16],
    )

    # 5. Sync Mobile Lynx brand marks when sibling repo is present
    if mobile_brand_dir.parent.parent.is_dir():
        save_png(mark_light_128, mobile_brand_dir / "logo-mark-128.png")
        save_png(mark_light_512, mobile_brand_dir / "logo-mark-512.png")
        print(f"Synced Mobile brand PNGs in {mobile_brand_dir}")

    print(f"Generated Code & Cafe Mini-Games brand assets in {public_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

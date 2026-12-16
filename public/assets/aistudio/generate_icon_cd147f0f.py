#!/usr/bin/env python3
"""
generate_icon.py
Generates icon.ico for the Manufacturing ERP application.
Called automatically by BUILD_EXE.bat if icon.ico is missing.
Can also be run manually: python generate_icon.py
"""

import struct
import io
import os
import sys


def make_frame(size):
    """Draw a factory/manufacturing icon frame at the given pixel size."""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("Installing Pillow...")
        import subprocess
        subprocess.check_call([sys.executable, "-m", "pip", "install", "pillow", "--quiet"])
        from PIL import Image, ImageDraw

    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    m = max(1, int(size * 0.05))
    r = max(2, int(size * 0.18))

    # Dark blue rounded background
    draw.rounded_rectangle([m, m, size - m - 1, size - m - 1],
                           radius=r, fill=(18, 52, 120, 255))
    # Lighter top half for depth
    draw.rounded_rectangle([m + 1, m + 1, size - m - 2, size // 2],
                           radius=r - 1, fill=(30, 80, 160, 140))

    # ── Factory building ──
    bw = int(size * 0.56)
    bh = int(size * 0.36)
    bx = (size - bw) // 2
    by = int(size * 0.40)

    # Building body (light)
    draw.rectangle([bx, by, bx + bw, by + bh], fill=(210, 230, 255, 255))

    # Roof bar (blue)
    roof_h = max(2, int(size * 0.055))
    draw.rectangle([bx, by, bx + bw, by + roof_h], fill=(30, 144, 255, 255))

    # Chimneys
    cw = max(2, int(size * 0.065))
    ch = int(size * 0.20)
    for cx_off in [0.10, 0.32, 0.54]:
        cx = bx + int(bw * cx_off)
        draw.rectangle([cx, by - ch, cx + cw, by], fill=(80, 160, 255, 255))
        # Smoke puff
        if size >= 32:
            pr = max(2, int(size * 0.05))
            draw.ellipse([cx - pr, by - ch - pr * 2,
                          cx + cw + pr, by - ch + pr],
                         fill=(180, 210, 255, 120))

    # Windows
    if size >= 32:
        wh = max(2, int(size * 0.075))
        ww = max(2, int(size * 0.075))
        wy = by + int(size * 0.11)
        for wx_off in [0.12, 0.36, 0.60, 0.80]:
            wx = bx + int(bw * wx_off)
            if wx + ww < bx + bw - 2:
                draw.rectangle([wx, wy, wx + ww, wy + wh],
                               fill=(30, 144, 255, 255))

    # Door
    dw = max(3, int(size * 0.10))
    dh = max(4, int(size * 0.13))
    dx = bx + (bw - dw) // 2
    dy = by + bh - dh
    draw.rectangle([dx, dy, dx + dw, dy + dh], fill=(8, 40, 100, 255))

    # Gear (bottom-right, larger sizes only)
    if size >= 64:
        gx = int(size * 0.70)
        gy = int(size * 0.70)
        gr = int(size * 0.12)
        draw.ellipse([gx - gr, gy - gr, gx + gr, gy + gr],
                     fill=(30, 144, 255, 255))
        gr2 = int(gr * 0.55)
        draw.ellipse([gx - gr2, gy - gr2, gx + gr2, gy + gr2],
                     fill=(10, 40, 110, 255))

    return img


def build_ico(output_path):
    """Build a proper multi-size ICO file using PNG compression per frame."""
    sizes = [16, 24, 32, 48, 64, 128, 256]
    png_datas = []

    print(f"  Generating {len(sizes)} icon sizes: {sizes}")
    for s in sizes:
        frame = make_frame(s)
        buf = io.BytesIO()
        frame.save(buf, format='PNG', optimize=True)
        png_datas.append(buf.getvalue())
        print(f"    ✓ {s}x{s}  ({len(png_datas[-1])} bytes)")

    # ICO file format:
    #   6-byte header  (reserved=0, type=1, count=N)
    #   N * 16-byte directory entries
    #   N PNG blobs
    num = len(sizes)
    header = struct.pack('<HHH', 0, 1, num)
    dir_offset = 6 + num * 16

    directory = b''
    offset = dir_offset
    for s, pdata in zip(sizes, png_datas):
        w = s if s < 256 else 0   # 0 means 256 in ICO spec
        h = s if s < 256 else 0
        entry = struct.pack('<BBBBHHII',
                            w, h,   # width, height
                            0,      # color count (0 = no palette)
                            0,      # reserved
                            1,      # color planes
                            32,     # bits per pixel
                            len(pdata),
                            offset)
        directory += entry
        offset += len(pdata)

    with open(output_path, 'wb') as f:
        f.write(header)
        f.write(directory)
        for pdata in png_datas:
            f.write(pdata)

    file_size = os.path.getsize(output_path)
    print(f"\n  ✅ icon.ico created successfully!")
    print(f"     Path : {output_path}")
    print(f"     Size : {file_size / 1024:.1f} KB")
    print(f"     Sizes: {sizes}")


if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'icon.ico')
    print("🏭 Manufacturing ERP - Icon Generator")
    print("=" * 40)
    try:
        build_ico(out)
        sys.exit(0)
    except Exception as e:
        print(f"\n❌ Error generating icon: {e}")
        sys.exit(1)

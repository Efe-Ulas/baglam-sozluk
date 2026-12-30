"""Generate modern EN-TR translation tiles app icon for Android (mipmap PNGs), Web, and Windows (.ico)."""
import os
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_bold_font(px: int):
    font_candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\calibrib.ttf",
    ]
    for path in font_candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, px)
            except Exception:
                pass
    return ImageFont.load_default()


def draw_icon(size: int) -> Image.Image:
    # Render at 4x for razor-sharp antialiasing
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # Smooth vertical Indigo -> Royal Blue gradient background masked to a modern squircle
    grad = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    top_rgb = (30, 58, 138)      # Deep Indigo (#1E3A8A)
    bot_rgb = (37, 99, 235)      # Vibrant Royal Blue (#2563EB)
    for y in range(s):
        t = y / max(1, s - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        gd.line([(0, y), (s, y)], fill=(r, g, b, 255))

    mask = Image.new("L", (s, s), 0)
    md = ImageDraw.Draw(mask)
    pad = int(s * 0.04)
    radius = int(s * 0.23)
    md.rounded_rectangle([pad, pad, s - pad, s - pad], radius=radius, fill=255)
    img.paste(grad, (0, 0), mask)

    d = ImageDraw.Draw(img)

    # Card 1 (Top-Left): Crisp Pure White card with bold Indigo "EN"
    c1_x1, c1_y1 = int(s * 0.12), int(s * 0.12)
    c1_x2, c1_y2 = int(s * 0.59), int(s * 0.54)
    c_rad = int(s * 0.11)

    # Soft shadow for Card 1
    sh = int(s * 0.020)
    d.rounded_rectangle([c1_x1 + sh, c1_y1 + sh, c1_x2 + sh, c1_y2 + sh], radius=c_rad, fill=(15, 23, 42, 65))
    d.rounded_rectangle([c1_x1, c1_y1, c1_x2, c1_y2], radius=c_rad, fill=(255, 255, 255, 255))

    font_tile = load_bold_font(int(s * 0.20))
    d.text(
        ((c1_x1 + c1_x2) // 2 - int(s * 0.015), (c1_y1 + c1_y2) // 2 - int(s * 0.01)),
        "EN",
        fill=(30, 58, 138, 255),
        font=font_tile,
        anchor="mm",
    )

    # Card 2 (Bottom-Right): Warm Orange card with crisp White "TR"
    c2_x1, c2_y1 = int(s * 0.41), int(s * 0.46)
    c2_x2, c2_y2 = int(s * 0.88), int(s * 0.88)

    # Soft drop shadow for Card 2
    d.rounded_rectangle([c2_x1 + sh, c2_y1 + sh, c2_x2 + sh, c2_y2 + sh], radius=c_rad, fill=(15, 23, 42, 85))
    # Clean blue separation border where cards overlap
    rim = max(3, int(s * 0.020))
    d.rounded_rectangle(
        [c2_x1 - rim, c2_y1 - rim, c2_x2 + rim, c2_y2 + rim],
        radius=c_rad + rim,
        fill=(34, 88, 210, 255),
    )
    d.rounded_rectangle([c2_x1, c2_y1, c2_x2, c2_y2], radius=c_rad, fill=(249, 115, 22, 255))

    d.text(
        ((c2_x1 + c2_x2) // 2, (c2_y1 + c2_y2) // 2),
        "TR",
        fill=(255, 255, 255, 255),
        font=font_tile,
        anchor="mm",
    )

    # Clean bidirectional curved arrows in top-right and bottom-left corners
    aw = max(4, int(s * 0.032))
    d.arc([int(s * 0.59), int(s * 0.16), int(s * 0.84), int(s * 0.41)], start=275, end=355, fill=(224, 242, 254, 240), width=aw)
    ax, ay = int(s * 0.835), int(s * 0.31)
    ah = int(s * 0.05)
    d.polygon([(ax, ay + ah // 2), (ax - ah, ay - ah // 2), (ax + ah // 2, ay - ah // 2)], fill=(224, 242, 254, 240))

    d.arc([int(s * 0.16), int(s * 0.59), int(s * 0.41), int(s * 0.84)], start=95, end=175, fill=(224, 242, 254, 240), width=aw)
    bx, by = int(s * 0.165), int(s * 0.69)
    d.polygon([(bx, by - ah // 2), (bx + ah, by + ah // 2), (bx - ah // 2, by + ah // 2)], fill=(224, 242, 254, 240))

    return img.resize((size, size), Image.Resampling.LANCZOS)


def main():
    mipmaps = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    for folder, px in mipmaps.items():
        out_dir = os.path.join(BASE_DIR, "android", "res", folder)
        os.makedirs(out_dir, exist_ok=True)
        icon = draw_icon(px)
        icon.save(os.path.join(out_dir, "ic_launcher.png"), "PNG")
        icon.save(os.path.join(out_dir, "ic_launcher_round.png"), "PNG")

    web_assets = os.path.join(BASE_DIR, "web", "assets")
    os.makedirs(web_assets, exist_ok=True)
    icon_256 = draw_icon(256)
    icon_256.save(os.path.join(web_assets, "icon.png"), "PNG")

    win_dir = os.path.join(BASE_DIR, "windows")
    os.makedirs(win_dir, exist_ok=True)
    ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    # Use native Windows 32-bit BMP/DIB frames so 16x16/24x24 Explorer list & taskbar icons always render crisply
    icon_256.save(os.path.join(win_dir, "icon.ico"), format="ICO", bitmap_format="bmp", sizes=ico_sizes)
    print("New EN-TR app icons generated successfully (BMP ICO)!")


if __name__ == "__main__":
    main()

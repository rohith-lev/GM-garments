import sys
import json
import os
import re
from PIL import Image, ImageDraw, ImageFont

def sanitize_slug(name):
    slug = re.sub(r'[^a-zA-Z0-9]+', '-', name).strip('-').lower()
    return slug[:40] or 'banner'

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing payload"}))
        sys.exit(1)

    try:
        data = json.loads(sys.argv[1])
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

    title = str(data.get('title') or 'GM GARMENTS SPECIAL OFFER').strip().upper()
    discount = str(data.get('discount') or 'SPECIAL DISCOUNT OFFER').strip().upper()
    subtitle = str(data.get('subtitle') or 'Direct Tirupur Surplus Wholesale & Retail Prices').strip()
    code = str(data.get('code') or '').strip().upper()
    slug = sanitize_slug(data.get('slug') or title)

    W, H = 1500, 500
    img = Image.new('RGB', (W, H), (14, 16, 22))
    draw = ImageDraw.Draw(img)

    # Deep emerald to midnight obsidian gradient
    for x in range(W):
        t = x / W
        r = int((1 - t) * 4 + t * 14)
        g = int((1 - t) * 36 + t * 16)
        b = int((1 - t) * 24 + t * 22)
        draw.line([(x, 0), (x, H)], fill=(r, g, b))

    # Gold rings/arcs
    draw.arc([W - 390, -120, W + 110, 380], 0, 360, fill=(245, 158, 11), width=2)
    draw.arc([W - 330, -70, W + 50, 320], 0, 360, fill=(229, 193, 88), width=1)
    draw.arc([W - 240, 160, W + 240, 640], 0, 360, fill=(245, 158, 11), width=2)

    # Composite official brand badge
    badge_paths = [
        'public/brand/gm-official-badge-cropped.png',
        'public/brand/gm-official-badge.png',
        'public/brand/gm-brand-transparent.png'
    ]
    for bp in badge_paths:
        if os.path.exists(bp):
            try:
                badge = Image.open(bp).convert('RGBA')
                new_h = 280
                new_w = int(new_h * (badge.width / badge.height))
                badge = badge.resize((new_w, new_h), Image.Resampling.LANCZOS)
                img.paste(badge, (W - new_w - 80, (H - new_h) // 2), badge)
                break
            except Exception:
                pass

    # Load system fonts with fallback
    def load_font(paths, size):
        for p in paths:
            if os.path.exists(p):
                try:
                    return ImageFont.truetype(p, size)
                except Exception:
                    pass
        return ImageFont.load_default()

    font_badge = load_font(['/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'], 15)
    font_title = load_font(['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'], 42)
    font_disc = load_font(['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'], 22)
    font_sub = load_font(['/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'], 19)
    font_btn = load_font(['/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'], 17)

    # Top Pill Tag
    draw.rounded_rectangle([90, 60, 420, 96], radius=18, fill=(245, 158, 11, 40), outline=(245, 158, 11), width=1)
    draw.text((110, 69), '★ EXCLUSIVE PROMOTIONAL OFFER', font=font_badge, fill=(245, 158, 11))

    # Main Title
    display_title = title if len(title) <= 36 else title[:34] + '...'
    draw.text((90, 118), display_title, font=font_title, fill=(255, 255, 255))

    # Discount highlight pill
    bbox = draw.textbbox((110, 203), discount, font=font_disc)
    pill_w = max(bbox[2] + 25, 320)
    draw.rounded_rectangle([90, 192, pill_w, 242], radius=12, fill=(245, 158, 11))
    draw.text((110, 204), discount, font=font_disc, fill=(16, 17, 22))

    # Subtitle
    display_sub = subtitle if len(subtitle) <= 65 else subtitle[:62] + '...'
    draw.text((90, 270), display_sub, font=font_sub, fill=(205, 210, 220))

    # Coupon Info
    if code:
        draw.text((90, 310), f'PROMO CODE: {code}', font=font_badge, fill=(229, 193, 88))

    # CTA Button
    btn_y = 355 if code else 340
    draw.rounded_rectangle([90, btn_y, 350, btn_y + 55], radius=28, fill=(245, 158, 11))
    draw.text((125, btn_y + 17), 'SHOP THIS OFFER →', font=font_btn, fill=(16, 17, 22))

    out_dir = 'public/uploads/banners'
    os.makedirs(out_dir, exist_ok=True)
    filename = f"{slug}-{int(os.times().elapsed * 1000)}.png"
    out_path = os.path.join(out_dir, filename)
    img.save(out_path, format='PNG', optimize=True)

    result = {
        "ok": True,
        "url": f"/uploads/banners/{filename}",
        "filename": filename,
        "width": W,
        "height": H
    }
    print(json.dumps(result))

if __name__ == '__main__':
    main()


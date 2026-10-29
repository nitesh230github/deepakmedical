#!/usr/bin/env python3
"""
optimize_images.py - images/ folder ki badi images ko chhota karta hai (file ka NAAM wahi rehta hai,
isliye website ke links nahi tootte).

Kya karta hai:
  - Jo image 1000px se badi hai use 1000px (lambai/chaudai me se jo badi ho) tak chhota karta hai
  - JPEG ko quality 82 par dobara save karta hai (aankh se farq nahi dikhta, size 50-70% kam)
  - Mobile photo ka ulta (rotated) hona theek karta hai aur EXIF (location, camera) hata deta hai
  - PNG ko PNG hi rakhta hai (transparency bani rehti hai), sirf optimize karta hai
  - Sirf tab badalta hai jab kam se kam 8% size bachta ho (bar-bar chalane par image kharab nahi hoti)
  - 60 KB se chhoti aur 1000px se chhoti image ko chhuta hi nahi

Ye folder chhode jaate hain (logo, social icons): images/website_images/, images/social/

Chalane ka tareeka (repo ke root se):
    python scripts/optimize_images.py --dry-run     # sirf dikhao kitna bachega, kuch badlo mat
    python scripts/optimize_images.py               # asli me badlo

Pillow chahiye:  pip install pillow
"""

import io
import os
import sys

from PIL import Image, ImageOps

IMAGES_DIR = "images"
SKIP_DIRS = {"website_images", "social"}     # logo / icons ko mat chhedo
MAX_SIDE = 1000                               # px
JPEG_QUALITY = 82
SKIP_UNDER_BYTES = 60 * 1024                  # isse chhoti (aur MAX_SIDE ke andar) image ko chhodo
MIN_SAVING = 0.08                             # kam se kam 8% bachna chahiye warna badlo mat
EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def encode(im, ext):
    """Image ko usi format me compress karke bytes lautata hai."""
    buf = io.BytesIO()
    if ext in (".jpg", ".jpeg"):
        if im.mode not in ("RGB", "L"):
            # transparency ho to safed peeche (JPEG me transparency nahi hoti)
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                bg = Image.new("RGB", im.size, (255, 255, 255))
                bg.paste(im, mask=im.split()[-1])
                im = bg
            else:
                im = im.convert("RGB")
        im.save(buf, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
    elif ext == ".png":
        im.save(buf, "PNG", optimize=True)
    else:  # .webp
        im.save(buf, "WEBP", quality=80, method=6)
    return buf.getvalue()


def process(path, dry_run):
    ext = os.path.splitext(path)[1].lower()
    old_size = os.path.getsize(path)
    try:
        with Image.open(path) as im:
            im.load()
            im = ImageOps.exif_transpose(im)          # rotation theek
            w, h = im.size
            too_big = max(w, h) > MAX_SIDE
            if old_size < SKIP_UNDER_BYTES and not too_big:
                return None
            if too_big:
                scale = MAX_SIDE / max(w, h)
                im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
            data = encode(im, ext)
    except Exception as err:                           # kharab / ajeeb file ho to chhod do
        print(f"  SKIP (padh nahi paaye) {path}: {err}")
        return None

    if len(data) > old_size * (1 - MIN_SAVING):
        return None                                    # kaafi bachat nahi, jaisa hai waisa rehne do
    if not dry_run:
        with open(path, "wb") as fh:
            fh.write(data)
    return old_size, len(data)


def main():
    dry_run = "--dry-run" in sys.argv
    if not os.path.isdir(IMAGES_DIR):
        sys.exit(f"'{IMAGES_DIR}' folder nahi mila. Script ko repo ke root folder se chalao.")

    total_old = total_new = changed = scanned = 0
    results = []
    for root, dirs, files in os.walk(IMAGES_DIR):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for name in sorted(files):
            if os.path.splitext(name)[1].lower() not in EXTS:
                continue
            path = os.path.join(root, name)
            scanned += 1
            res = process(path, dry_run)
            if res:
                changed += 1
                total_old += res[0]
                total_new += res[1]
                results.append((res[0] - res[1], path, res[0], res[1]))

    results.sort(reverse=True)
    for saved, path, old, new in results[:15]:
        print(f"  {path}: {old // 1024} KB -> {new // 1024} KB")
    if len(results) > 15:
        print(f"  ... aur {len(results) - 15} images")

    mode = "DRY-RUN (kuch badla nahi)" if dry_run else "BADLA GAYA"
    print(f"\n[{mode}] {scanned} images dekhi, {changed} chhoti hui.")
    if changed:
        print(f"Size: {total_old / 1048576:.1f} MB -> {total_new / 1048576:.1f} MB "
              f"({(1 - total_new / total_old) * 100:.0f}% kam, {(total_old - total_new) / 1048576:.1f} MB bachat)")


if __name__ == "__main__":
    main()

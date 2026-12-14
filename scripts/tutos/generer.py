"""Génère les tutoriels vidéo « Ouvrir un fichier ZIP » (Android, iPhone, Windows, Mac).

Vidéos originales Maketia, sans visage ni voix : des écrans simplifiés, animés, avec une légende par étape.
Usage : python3 scripts/tutos/generer.py  -> public/tutos/<nom>.mp4 et <nom>.jpg (image d'attente)
Demande ffmpeg et Pillow.
"""
import os, shutil, subprocess, tempfile, math
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "tutos")
os.makedirs(OUT, exist_ok=True)
F = "/usr/share/fonts/truetype/crosextra/"
def font(size, bold=False, serif=False):
    name = ("Caladea-Bold.ttf" if bold else "Caladea-Regular.ttf") if serif else ("Carlito-Bold.ttf" if bold else "Carlito-Regular.ttf")
    return ImageFont.truetype(F + name, size)

BG, INK, MUTED, VIOLET, SOFT, LINE, WHITE = "#fdf9fc", "#1d1430", "#615b6e", "#730c66", "#f8ecf6", "#e6dbe4", "#ffffff"
FPS = 15


def ease(t):
    t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)


def tap(d, x, y, t, r=26):
    """Cercle qui grossit et s'efface : le doigt touche ici."""
    p = (t * 1.4) % 1.0
    rr = r + 22 * p
    a = int(200 * (1 - p))
    d.ellipse([x - rr, y - rr, x + rr, y + rr], outline=(115, 12, 102, a), width=5)
    d.ellipse([x - r * .55, y - r * .55, x + r * .55, y + r * .55], fill=(115, 12, 102, 170))


def file_icon(d, x, y, s, label="ZIP", color=VIOLET):
    d.rounded_rectangle([x, y, x + s, y + s * 1.25], radius=int(s * .12), fill=SOFT, outline=color, width=3)
    f = font(int(s * .32), True)
    d.text((x + s / 2, y + s * .66), label, fill=color, font=f, anchor="mm")


def folder_icon(d, x, y, s):
    d.rounded_rectangle([x, y + s * .12, x + s * .45, y + s * .3], radius=6, fill="#e0b6d6")
    d.rounded_rectangle([x, y + s * .22, x + s * 1.2, y + s * .95], radius=int(s * .1), fill="#e9c6e1")


def caption(img, step, total, text, w, h, vertical):
    d = ImageDraw.Draw(img, "RGBA")
    bh = 210 if vertical else 120
    d.rectangle([0, h - bh, w, h], fill=INK)
    fs = 40 if vertical else 36
    d.text((40, h - bh + 28), f"Étape {step} sur {total}", fill="#e6bfe0", font=font(26 if vertical else 24, True))
    words, lines, cur = text.split(), [], ""
    f = font(fs, True)
    for wd in words:
        t = (cur + " " + wd).strip()
        if d.textlength(t, font=f) > w - 80:
            lines.append(cur); cur = wd
        else:
            cur = t
    lines.append(cur)
    for i, ln in enumerate(lines):
        d.text((40, h - bh + 70 + i * (fs + 8)), ln, fill=WHITE, font=f)


def title_card(img, w, h, title, sub):
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle([0, 0, w, h], fill=BG)
    d.ellipse([w * .55, -h * .15, w * 1.25, h * .45], fill="#f1d6eb")
    d.text((w / 2, h * .42), title, fill=INK, font=font(int(min(w, h) * .085), False, True), anchor="mm")
    d.text((w / 2, h * .42 + min(w, h) * .11), sub, fill=VIOLET, font=font(int(min(w, h) * .05), True), anchor="mm")
    d.text((w / 2, h - 60), "maketia", fill=MUTED, font=font(30, True), anchor="mm")


# ---------- Écrans de téléphone ----------
def phone_frame(d, w, h):
    px, py, pw, ph = w * .1, 60, w * .8, h - 320
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=50, fill=WHITE, outline=LINE, width=4)
    return px + 24, py + 40, pw - 48, ph - 60


def android_scene(step, t, w, h):
    img = Image.new("RGB", (w, h), BG); d = ImageDraw.Draw(img, "RGBA")
    x, y, cw, ch = phone_frame(d, w, h)
    d.text((x + 10, y + 10), "Fichiers", fill=INK, font=font(40, True))
    if step == 1:
        for i, (ic, lab) in enumerate([("dl", "Téléchargements"), ("img", "Images"), ("vid", "Vidéos"), ("doc", "Documents")]):
            yy = y + 110 + i * 110
            d.rounded_rectangle([x, yy, x + cw, yy + 90], radius=18, fill=SOFT if i == 0 else "#f6f2f5")
            d.text((x + 30, yy + 45), lab, fill=INK, font=font(34, i == 0), anchor="lm")
        tap(d, x + cw * .7, y + 155, t)
    elif step == 2:
        d.text((x + 10, y + 70), "Téléchargements", fill=MUTED, font=font(30))
        for i, (lab, z) in enumerate([("guide-complet.zip", True), ("photo.jpg", False), ("facture.pdf", False)]):
            yy = y + 140 + i * 120
            d.rounded_rectangle([x, yy, x + cw, yy + 100], radius=18, fill=SOFT if z else "#f6f2f5")
            file_icon(d, x + 20, yy + 14, 58, "ZIP" if z else ("JPG" if i == 1 else "PDF"), VIOLET if z else MUTED)
            d.text((x + 100, yy + 50), lab, fill=INK, font=font(32, z), anchor="lm")
        tap(d, x + cw * .55, y + 190, t)
    else:
        d.text((x + 10, y + 70), "guide-complet.zip", fill=MUTED, font=font(30))
        for i, lab in enumerate(["Chapitre 1.pdf", "Chapitre 2.pdf", "Bonus.pdf"]):
            yy = y + 140 + i * 100
            d.text((x + 30, yy + 40), lab, fill=INK, font=font(30), anchor="lm")
        if t < .5:
            by = y + ch - 140
            d.rounded_rectangle([x + cw * .2, by, x + cw * .8, by + 90], radius=45, fill=VIOLET)
            d.text((x + cw / 2, by + 45), "Extraire", fill=WHITE, font=font(36, True), anchor="mm")
            tap(d, x + cw / 2, by + 45, t * 2)
        else:
            a = ease((t - .5) * 3)
            d.rectangle([x - 24, y - 40, x + cw + 24, y + ch + 20], fill=(29, 20, 48, int(90 * a)))
            by = y + ch * .35
            d.rounded_rectangle([x + 10, by, x + cw - 10, by + 300], radius=30, fill=WHITE)
            d.text((x + cw / 2, by + 70), "Extraction terminée", fill=INK, font=font(38, True), anchor="mm")
            folder_icon(d, x + cw / 2 - 50, by + 110, 85)
            d.text((x + cw / 2, by + 250), "Terminé", fill=VIOLET, font=font(36, True), anchor="mm")
    return img


def iphone_scene(step, t, w, h):
    img = Image.new("RGB", (w, h), BG); d = ImageDraw.Draw(img, "RGBA")
    x, y, cw, ch = phone_frame(d, w, h)
    if step == 1:
        d.text((x + 10, y + 10), "Parcourir", fill=INK, font=font(44, True))
        for i, lab in enumerate(["iCloud Drive", "Sur mon iPhone", "Téléchargements"]):
            yy = y + 110 + i * 100
            d.rounded_rectangle([x, yy, x + cw, yy + 84], radius=16, fill=SOFT if i == 2 else "#f6f2f5")
            d.text((x + 30, yy + 42), lab, fill=INK, font=font(34, i == 2), anchor="lm")
        tap(d, x + cw * .7, y + 352, t)
    else:
        d.text((x + 10, y + 10), "Téléchargements", fill=INK, font=font(44, True))
        gx, gy = x + 30, y + 130
        file_icon(d, gx, gy, 130)
        d.text((gx + 65, gy + 190), "guide-complet", fill=INK, font=font(26), anchor="mm")
        d.text((gx + 65, gy + 222), ".zip", fill=MUTED, font=font(24), anchor="mm")
        if step == 2:
            tap(d, gx + 65, gy + 80, t)
        else:
            a = ease(t * 2)
            fx = gx + 260
            img2 = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d2 = ImageDraw.Draw(img2)
            folder_icon(d2, fx, gy + 20, 120)
            d2.text((fx + 72, gy + 190), "guide-complet", fill=INK, font=font(26), anchor="mm")
            img2.putalpha(img2.getchannel("A").point(lambda v: int(v * a)))
            img.paste(img2, (0, 0), img2)
            if t > .6:
                tap(ImageDraw.Draw(img, "RGBA"), fx + 72, gy + 80, (t - .6) * 2.5)
    return img


# ---------- Écrans d'ordinateur ----------
def window(d, w, h, title):
    x, y, ww, wh = 80, 50, w - 160, h - 230
    d.rounded_rectangle([x, y, x + ww, y + wh], radius=16, fill=WHITE, outline=LINE, width=3)
    d.rectangle([x + 2, y + 2, x + ww - 2, y + 56], fill="#f6f2f5")
    d.text((x + 24, y + 28), title, fill=INK, font=font(28, True), anchor="lm")
    return x, y + 70, ww, wh - 70


def windows_scene(step, t, w, h):
    img = Image.new("RGB", (w, h), BG); d = ImageDraw.Draw(img, "RGBA")
    x, y, ww, wh = window(d, w, h, "Téléchargements")
    file_icon(d, x + 60, y + 40, 90)
    d.text((x + 105, y + 175), "guide-complet.zip", fill=INK, font=font(24), anchor="mm")
    if step == 1:
        tap(d, x + 105, y + 95, t)
    elif step == 2:
        mx, my = x + 170, y + 60
        d.rounded_rectangle([mx, my, mx + 330, my + 250], radius=10, fill=WHITE, outline=LINE, width=2)
        for i, lab in enumerate(["Ouvrir", "Extraire tout…", "Partager", "Propriétés"]):
            yy = my + 15 + i * 58
            if i == 1:
                d.rounded_rectangle([mx + 8, yy, mx + 322, yy + 48], radius=8, fill=SOFT)
            d.text((mx + 26, yy + 24), lab, fill=INK, font=font(26, i == 1), anchor="lm")
        tap(d, mx + 200, my + 97, t)
    else:
        if t < .55:
            dx, dy = x + ww / 2 - 300, y + 30
            d.rounded_rectangle([dx, dy, dx + 600, dy + 300], radius=12, fill=WHITE, outline=VIOLET, width=3)
            d.text((dx + 30, dy + 40), "Extraire les dossiers compressés", fill=INK, font=font(28, True), anchor="lm")
            d.rounded_rectangle([dx + 30, dy + 90, dx + 570, dy + 140], radius=6, outline=LINE, width=2)
            d.text((dx + 44, dy + 115), "Téléchargements\\guide-complet", fill=MUTED, font=font(22), anchor="lm")
            d.rounded_rectangle([dx + 400, dy + 220, dx + 570, dy + 272], radius=8, fill=VIOLET)
            d.text((dx + 485, dy + 246), "Extraire", fill=WHITE, font=font(26, True), anchor="mm")
            tap(d, dx + 485, dy + 246, t * 2)
        else:
            a = ease((t - .55) * 3)
            img2 = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d2 = ImageDraw.Draw(img2)
            folder_icon(d2, x + 260, y + 50, 100)
            d2.text((x + 320, y + 175), "guide-complet", fill=INK, font=font(24), anchor="mm")
            img2.putalpha(img2.getchannel("A").point(lambda v: int(v * a)))
            img.paste(img2, (0, 0), img2)
    return img


def mac_scene(step, t, w, h):
    img = Image.new("RGB", (w, h), BG); d = ImageDraw.Draw(img, "RGBA")
    x, y, ww, wh = window(d, w, h, "Téléchargements")
    for i, c in enumerate(["#ff5f57", "#febc2e", "#28c840"]):
        d.ellipse([x + ww - 120 + i * 30, y - 52, x + ww - 104 + i * 30, y - 36], fill=c)
    d.rectangle([x, y - 14, x + 220, y + wh], fill="#f8f4f7")
    for i, lab in enumerate(["Récents", "Applications", "Bureau", "Téléchargements"]):
        d.text((x + 24, y + 30 + i * 48), lab, fill=VIOLET if i == 3 else MUTED, font=font(24, i == 3))
    fx, fy = x + 300, y + 40
    file_icon(d, fx, fy, 90)
    d.text((fx + 45, fy + 135), "guide-complet.zip", fill=INK, font=font(24), anchor="mm")
    if step == 1:
        tap(d, x + 110, y + 30 + 3 * 48 + 14, t)
    elif step == 2:
        tap(d, fx + 45, fy + 55, t, 24)
        if (t * 1.4) % 1 < .25:
            d.text((fx + 45, fy - 30), "double-clic", fill=VIOLET, font=font(22, True), anchor="mm")
    else:
        a = ease(t * 2)
        img2 = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d2 = ImageDraw.Draw(img2)
        folder_icon(d2, fx + 200, fy + 10, 100)
        d2.text((fx + 260, fy + 135), "guide-complet", fill=INK, font=font(24), anchor="mm")
        img2.putalpha(img2.getchannel("A").point(lambda v: int(v * a)))
        img.paste(img2, (0, 0), img2)
    return img


VIDEOS = [
    ("zip-android", (720, 1280), "Sur Android", android_scene, [
        "Ouvre l'appli Fichiers, puis Téléchargements.",
        "Touche le fichier .zip que tu as acheté.",
        "Touche « Extraire », puis « Terminé ».",
    ]),
    ("zip-iphone", (720, 1280), "Sur iPhone", iphone_scene, [
        "Ouvre l'appli Fichiers, puis Téléchargements.",
        "Touche le fichier .zip que tu as acheté.",
        "Un dossier du même nom apparaît : ouvre-le.",
    ]),
    ("zip-windows", (1280, 720), "Sur Windows", windows_scene, [
        "Ouvre le dossier Téléchargements.",
        "Clic droit sur le fichier .zip, puis « Extraire tout… ».",
        "Clique sur « Extraire » : ton dossier est prêt.",
    ]),
    ("zip-mac", (1280, 720), "Sur Mac", mac_scene, [
        "Dans le Finder, ouvre Téléchargements.",
        "Double-clique sur le fichier .zip.",
        "Un dossier du même nom apparaît : ouvre-le.",
    ]),
]

for slug, (w, h), sub, scene, steps in VIDEOS:
    vertical = h > w
    tmp = tempfile.mkdtemp()
    n = 0
    def save(img):
        global n
        img.save(os.path.join(tmp, f"{n:05d}.png")); n += 1
    for i in range(int(FPS * 1.8)):
        img = Image.new("RGB", (w, h)); title_card(img, w, h, "Ouvrir un fichier ZIP", sub); save(img)
    poster = None
    for si, text in enumerate(steps, 1):
        frames = int(FPS * 3.6)
        for i in range(frames):
            img = scene(si, i / frames, w, h); caption(img, si, len(steps), text, w, h, vertical); save(img)
            if si == 2 and i == frames // 3:
                poster = img.copy()
    for i in range(int(FPS * 1.6)):
        img = Image.new("RGB", (w, h)); title_card(img, w, h, "C'est prêt !", "Ouvre ton dossier"); save(img)
    out = os.path.join(OUT, slug + ".mp4")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(tmp, "%05d.png"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "30", "-preset", "slow", "-movflags", "+faststart", out], check=True)
    (poster or img).convert("RGB").resize((w // 2, h // 2)).save(os.path.join(OUT, slug + ".jpg"), quality=78)
    shutil.rmtree(tmp)
    print(slug, os.path.getsize(out) // 1024, "Ko")

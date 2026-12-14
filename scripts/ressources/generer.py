"""Génère les ressources gratuites de Maketia (guides et modèles à modifier dans Canva).

Contenus originaux de Maketia. Polices libres : Caladea (titres) et Carlito (texte).
Usage : python3 scripts/ressources/generer.py  -> public/ressources/*.pdf et apercus/*.jpg
"""
import os, subprocess
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FONTS = "/usr/share/fonts/truetype/crosextra/"
pdfmetrics.registerFont(TTFont("Titre", FONTS + "Caladea-Regular.ttf"))
pdfmetrics.registerFont(TTFont("TitreB", FONTS + "Caladea-Bold.ttf"))
pdfmetrics.registerFont(TTFont("Texte", FONTS + "Carlito-Regular.ttf"))
pdfmetrics.registerFont(TTFont("TexteB", FONTS + "Carlito-Bold.ttf"))

INK, MUTED = HexColor("#1d1430"), HexColor("#615b6e")
CREAM, BUTTER, HONEY, SUN, AMBER = (HexColor(c) for c in ("#fdf9fc", "#f8ecf6", "#f1d6eb", "#c98fc0", "#730c66"))
LILAC, BLUE, WHITE, LINE = HexColor("#efe9ff"), HexColor("#e6efff"), HexColor("#ffffff"), HexColor("#eee8da")

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public", "ressources")
PREV = os.path.join(OUT, "apercus")
os.makedirs(PREV, exist_ok=True)

A4 = (595, 842)


def text(c, s, x, y, w, font="Texte", size=12, color=INK, lead=1.45):
    """Écrit un paragraphe à la ligne et renvoie la hauteur restante (y du bas)."""
    c.setFillColor(color); c.setFont(font, size)
    for line in simpleSplit(s, font, size, w):
        c.drawString(x, y, line); y -= size * lead
    return y


def bg(c, color, size=A4):
    c.setFillColor(color); c.rect(0, 0, size[0], size[1], stroke=0, fill=1)


def footer(c, n):
    c.setFont("Texte", 9); c.setFillColor(MUTED)
    c.drawString(48, 28, "Maketia · ressource gratuite")
    c.drawRightString(A4[0] - 48, 28, str(n))


def guide(slug, title, sub, sections, intro):
    """Guide A4 : une couverture puis des sections numérotées."""
    c = canvas.Canvas(os.path.join(OUT, slug + ".pdf"), pagesize=A4)
    c.setTitle(title); c.setAuthor("Maketia")
    bg(c, CREAM)
    c.setFillColor(HONEY); c.circle(A4[0] - 80, A4[1] - 90, 150, stroke=0, fill=1)
    c.setFillColor(BUTTER); c.circle(90, 140, 110, stroke=0, fill=1)
    c.setFillColor(AMBER); c.setFont("TexteB", 11); c.drawString(56, A4[1] - 140, "GUIDE GRATUIT")
    y = text(c, title, 56, A4[1] - 190, 470, "Titre", 40, INK, 1.15)
    text(c, sub, 56, y - 14, 430, "Texte", 15, MUTED)
    c.setFont("TexteB", 12); c.setFillColor(INK); c.drawString(56, 70, "maketia")
    c.showPage()
    page, y = 2, A4[1] - 56
    bg(c, WHITE)
    y = text(c, intro, 56, y, 483, "Texte", 13, MUTED) - 14
    for i, (h, body) in enumerate(sections, 1):
        need = 50 + 12.5 * 1.45 * len(simpleSplit(body, "Texte", 12.5, 440)) + 17 * 1.2 * (len(simpleSplit(h, "TitreB", 17, 440)) - 1)
        if y - need < 46:
            footer(c, page); c.showPage(); page += 1; bg(c, WHITE); y = A4[1] - 70
        c.setFillColor(BUTTER); c.roundRect(56, y - 22, 30, 30, 8, stroke=0, fill=1)
        c.setFillColor(AMBER); c.setFont("TexteB", 13); c.drawCentredString(71, y - 12, str(i))
        yy = text(c, h, 100, y - 10, 440, "TitreB", 17, INK, 1.2)
        y = text(c, body, 100, yy - 4, 440, "Texte", 12.5, INK) - 12
    footer(c, page); c.save()


guide(
    "lancer-en-7-jours", "Lance ton premier produit digital en 7 jours",
    "Un jour, une étape. À la fin de la semaine, ton produit est en vente et tes premiers contacts l'ont vu.",
    [
        ("Jour 1 · Choisis un problème précis", "Note les questions qu'on te pose souvent : en message privé, en commentaire, au travail. Choisis-en une que tu sais résoudre et qui empêche les gens d'avancer. « Apprendre Excel » est trop large ; « faire son budget du mois sur Excel » est précis."),
        ("Jour 2 · Vérifie que des gens la cherchent", "Cherche la question sur TikTok, YouTube et dans tes groupes WhatsApp. Si des gens la posent déjà, c'est bon signe. Demande à cinq personnes de ton entourage si elles paieraient pour une solution claire."),
        ("Jour 3 · Choisis le format le plus simple", "Un guide PDF, une liste de modèles ou une mini-formation de quelques vidéos courtes. Prends le format que tu peux finir cette semaine : tu l'amélioreras après tes premières ventes."),
        ("Jour 4 · Crée la première version", "Va droit au résultat promis. Un bon produit court vaut mieux qu'un long produit jamais terminé. Termine par les prochaines étapes pour ton client."),
        ("Jour 5 · Fixe ton prix en FCFA", "Regarde ce que coûtent des produits proches. Choisis un prix rond que ton public peut payer par Wave ou Orange Money sans hésiter. Tu pourras le monter quand tu auras des avis."),
        ("Jour 6 · Mets ta page de vente en ligne", "Sur Maketia, donne le nom et le prix de ton produit : l'IA écrit ta page. Relis-la, corrige ce qui ne te ressemble pas, ajoute ton fichier et publie."),
        ("Jour 7 · Annonce-le", "Publie sur ton statut WhatsApp, sur TikTok et dans tes groupes. Écris aussi personnellement à dix personnes qui t'ont déjà posé la question. Demande un avis à tes premiers acheteurs."),
    ],
    "Ce guide est fait pour aller vite. Ne cherche pas la perfection : cherche ta première vente. Chaque étape tient en une soirée.",
)

guide(
    "idees-de-produits", "12 idées de produits digitaux à vendre",
    "Des idées simples à créer depuis ce que tu sais déjà faire, et pour qui elles sont utiles.",
    [
        ("Un guide pratique sur ton métier", "Ce que tu as appris en années de travail, résumé en étapes claires. Pour les débutants de ton domaine."),
        ("Des modèles de documents", "CV, lettres, devis, factures, contrats simples. Pour ceux qui veulent gagner du temps sans partir d'une page blanche."),
        ("Un tableau Excel ou Google Sheets prêt à remplir", "Budget du mois, suivi d'épargne, gestion de stock d'une boutique. Pour les gens qui veulent mettre de l'ordre dans leurs chiffres."),
        ("Une mini-formation vidéo", "Trois à cinq vidéos courtes sur un seul savoir-faire : monter une vidéo sur téléphone, coudre un modèle, faire ses premières ventes en ligne."),
        ("Des recettes et plans de repas", "Repas de la semaine, recettes locales, cuisine pour petits budgets. Pour les familles et les étudiants."),
        ("Un programme sportif", "Plan d'entraînement à la maison, sans matériel, semaine par semaine."),
        ("Des modèles Canva", "Visuels pour statuts WhatsApp, publications, couvertures d'e-book. Pour les petites entreprises qui veulent paraître pro."),
        ("Un guide de préparation", "Concours, examen, entretien d'embauche, demande de visa d'études : les étapes et les pièges à éviter."),
        ("Des fiches de révision", "Résumés de cours par matière et par niveau. Pour les élèves et leurs parents."),
        ("Un pack de prompts IA", "Des demandes prêtes à copier pour écrire, vendre ou étudier avec ChatGPT ou Claude."),
        ("Des presets photo ou des sons", "Réglages Lightroom, musiques libres de droits, effets sonores. Pour les créateurs de contenu."),
        ("Un guide de business local", "Ouvrir un maquis, lancer une boutique en ligne, vendre sur le marché : ce qu'il faut savoir avant de commencer."),
    ],
    "Le meilleur produit est souvent celui que tu sais déjà expliquer. Choisis une idée, puis suis le guide « Lance ton premier produit digital en 7 jours ».",
)

guide(
    "page-de-vente-claire", "La page de vente claire, bloc par bloc",
    "Les blocs qui aident un visiteur à comprendre ton offre et à payer sans hésiter.",
    [
        ("Le titre : le résultat, pas le produit", "Dis ce que ton client obtient. « Fais ton budget du mois en 15 minutes » parle plus que « Guide Excel »."),
        ("Le sous-titre : pour qui et comment", "Une phrase qui dit à qui s'adresse le produit et sous quelle forme il arrive (PDF, vidéos, modèles)."),
        ("Le problème", "Décris la situation de ton client avec ses mots. S'il se reconnaît, il continue de lire."),
        ("Ce qu'il y a dedans", "Liste les parties de ton produit. Pour chaque partie, dis ce qu'elle permet de faire."),
        ("Pour qui ce n'est pas fait", "Une ou deux lignes honnêtes. Elles rassurent ceux à qui le produit convient."),
        ("Les avis de vrais clients", "Ajoute seulement des messages réels, avec l'accord de la personne. Pas d'avis, pas de bloc : c'est plus crédible qu'un faux témoignage."),
        ("Le prix et le paiement", "Le prix en FCFA, bien visible, et les moyens de paiement acceptés : Wave, Orange Money, MTN, Moov, carte."),
        ("Les questions fréquentes", "Réponds aux trois questions qu'on te pose toujours : comment je reçois le produit, en combien de temps, et si je bloque."),
    ],
    "Sur téléphone, ton visiteur lit vite. Chaque bloc doit tenir en quelques lignes et faire avancer vers le bouton d'achat.",
)

guide(
    "verifications-avant-lancement", "15 vérifications avant de lancer",
    "À cocher la veille de ton lancement pour éviter les oublis qui coûtent des ventes.",
    [
        ("Le titre dit un résultat", "Un visiteur comprend en cinq secondes ce qu'il va obtenir."),
        ("Le prix est en FCFA et bien visible", "Pas besoin de descendre longtemps pour le trouver."),
        ("Ton fichier s'ouvre sur téléphone", "Ouvre-le toi-même sur un téléphone avant de publier."),
        ("Le paiement marche", "Fais un achat test ou demande à un proche de le faire."),
        ("L'e-mail de livraison arrive", "Vérifie aussi le dossier des courriers indésirables."),
        ("La page se lit bien sur téléphone", "Pas de texte trop petit, pas de bloc trop long."),
        ("Les avis sont réels", "Aucun témoignage inventé, aucun chiffre de résultat non vérifié."),
        ("Tes coordonnées sont visibles", "Un client doit savoir comment te joindre en cas de souci."),
        ("Tu as une image de couverture nette", "Elle sert sur la page et sur tes réseaux."),
        ("Ton message d'annonce est prêt", "Un texte court pour WhatsApp, un autre pour TikTok."),
        ("Ta liste de premières personnes est prête", "Dix personnes à qui écrire personnellement le jour J."),
        ("Ton lien est court et facile à partager", "Teste-le dans WhatsApp : l'aperçu s'affiche bien."),
        ("Tu sais répondre aux trois questions courantes", "Livraison, délai, aide en cas de blocage."),
        ("Tu as prévu une relance", "Un message deux ou trois jours après le lancement."),
        ("Tu as noté où mesurer tes ventes", "Ton tableau de bord Maketia montre visites, clics et ventes de chaque page."),
    ],
    "Coche chaque ligne. S'il en reste, mieux vaut décaler ton lancement d'un jour que perdre tes premiers acheteurs.",
)


# ---------- Modèles à modifier dans Canva ----------
def covers():
    size = (800, 1200)
    c = canvas.Canvas(os.path.join(OUT, "couvertures-ebook.pdf"), pagesize=size)
    c.setTitle("3 couvertures d'e-book"); c.setAuthor("Maketia")
    W, H = size
    # 1. Crème et miel
    bg(c, CREAM, size); c.setFillColor(HONEY); c.rect(0, 0, W, 330, stroke=0, fill=1)
    c.setFillColor(AMBER); c.setFont("TexteB", 22); c.drawString(70, H - 120, "GUIDE PRATIQUE")
    y = text(c, "Titre de ton e-book sur deux lignes", 70, H - 230, 640, "Titre", 76, INK, 1.1)
    text(c, "Le résultat que ton lecteur obtient, en une phrase", 70, y - 20, 600, "Texte", 30, MUTED)
    c.setFillColor(INK); c.setFont("TexteB", 30); c.drawString(70, 140, "Ton nom")
    c.showPage()
    # 2. Encre et filet jaune
    bg(c, INK, size); c.setFillColor(SUN); c.rect(70, H - 200, 120, 10, stroke=0, fill=1)
    y = text(c, "Titre de ton e-book", 70, H - 300, 660, "Titre", 86, CREAM, 1.1)
    text(c, "Sous-titre qui dit pour qui et pourquoi", 70, y - 20, 620, "Texte", 32, HexColor("#e9e3f5"))
    c.setFillColor(HONEY); c.setFont("TexteB", 30); c.drawString(70, 140, "Ton nom")
    c.showPage()
    # 3. Lilas et cercle
    bg(c, LILAC, size); c.setFillColor(WHITE); c.circle(W - 120, H - 160, 260, stroke=0, fill=1)
    c.setFillColor(BUTTER); c.circle(150, 260, 180, stroke=0, fill=1)
    c.setFillColor(HexColor("#5a3fb0")); c.setFont("TexteB", 22); c.drawString(70, H - 420, "MÉTHODE SIMPLE")
    y = text(c, "Titre court et fort", 70, H - 520, 660, "TitreB", 92, INK, 1.05)
    text(c, "Une promesse claire pour ton lecteur", 70, y - 20, 620, "Texte", 32, MUTED)
    c.setFillColor(INK); c.setFont("TexteB", 30); c.drawString(70, 120, "Ton nom")
    c.save()


def socials():
    size = (1080, 1080)
    c = canvas.Canvas(os.path.join(OUT, "visuels-reseaux.pdf"), pagesize=size)
    c.setTitle("4 visuels carrés pour annoncer ton produit"); c.setAuthor("Maketia")
    W, H = size
    # 1. Lancement
    bg(c, CREAM, size); c.setFillColor(HONEY); c.circle(W - 140, H - 140, 260, stroke=0, fill=1)
    c.setFillColor(AMBER); c.setFont("TexteB", 34); c.drawString(90, H - 200, "C'EST DISPONIBLE")
    y = text(c, "Le nom de ton produit", 90, H - 330, 880, "Titre", 110, INK, 1.05)
    text(c, "Ce qu'il va changer pour toi, en une phrase", 90, y - 30, 820, "Texte", 44, MUTED)
    c.setFillColor(INK); c.roundRect(90, 110, 520, 100, 50, stroke=0, fill=1)
    c.setFillColor(CREAM); c.setFont("TexteB", 38); c.drawCentredString(350, 148, "Lien dans ma bio")
    c.showPage()
    # 2. Ce que tu vas apprendre
    bg(c, WHITE, size); c.setFillColor(BUTTER); c.rect(0, H - 300, W, 300, stroke=0, fill=1)
    text(c, "Ce que tu vas apprendre", 90, H - 180, 900, "Titre", 84, INK, 1.05)
    for i, s in enumerate(["Premier point clé de ton produit", "Deuxième point clé", "Troisième point clé"]):
        yy = H - 430 - i * 170
        c.setFillColor(HONEY); c.circle(130, yy + 14, 34, stroke=0, fill=1)
        c.setFillColor(INK); c.setFont("TexteB", 36); c.drawCentredString(130, yy + 2, str(i + 1))
        c.setFont("Texte", 46); c.drawString(200, yy, s)
    c.showPage()
    # 3. Offre de lancement
    bg(c, INK, size); c.setFillColor(SUN); c.rect(90, H - 190, 160, 12, stroke=0, fill=1)
    y = text(c, "Offre de lancement", 90, H - 320, 900, "Titre", 110, CREAM, 1.05)
    text(c, "Ton prix en FCFA jusqu'à ta date", 90, y - 30, 900, "Texte", 54, HONEY)
    c.setFillColor(HexColor("#e9e3f5")); c.setFont("Texte", 36)
    c.drawString(90, 150, "Paiement par Wave, Orange Money, MTN, Moov ou carte")
    c.showPage()
    # 4. Message d'un client (à remplir avec un vrai message)
    bg(c, LILAC, size); c.setFillColor(WHITE); c.roundRect(80, 220, W - 160, H - 420, 40, stroke=0, fill=1)
    c.setFillColor(HexColor("#5a3fb0")); c.setFont("TitreB", 160); c.drawString(130, H - 340, "“")
    text(c, "Colle ici le vrai message d'un client, avec son accord.", 140, H - 420, 800, "Titre", 58, INK, 1.15)
    c.setFillColor(MUTED); c.setFont("TexteB", 36); c.drawString(140, 290, "Prénom du client, ville")
    c.save()


def layout():
    c = canvas.Canvas(os.path.join(OUT, "mise-en-page-ebook.pdf"), pagesize=A4)
    c.setTitle("Modèle de mise en page d'e-book"); c.setAuthor("Maketia")
    W, H = A4
    # Couverture
    bg(c, CREAM); c.setFillColor(HONEY); c.rect(0, 0, W, 200, stroke=0, fill=1)
    y = text(c, "Titre de ton e-book", 56, H - 220, 480, "Titre", 48, INK, 1.1)
    text(c, "Sous-titre qui dit le résultat", 56, y - 10, 480, "Texte", 18, MUTED)
    c.setFont("TexteB", 16); c.setFillColor(INK); c.drawString(56, 90, "Ton nom")
    c.showPage()
    # Sommaire
    bg(c, WHITE); text(c, "Sommaire", 56, H - 100, 480, "Titre", 36, INK)
    for i in range(1, 7):
        yy = H - 170 - i * 44
        c.setFont("Texte", 15); c.setFillColor(INK); c.drawString(56, yy, f"Chapitre {i} · Titre du chapitre")
        c.setFillColor(MUTED); c.drawRightString(W - 56, yy, str(2 + i * 3))
        c.setStrokeColor(LINE); c.line(56, yy - 14, W - 56, yy - 14)
    footer(c, 2); c.showPage()
    # Ouverture de chapitre
    bg(c, BUTTER); c.setFillColor(AMBER); c.setFont("TexteB", 14); c.drawString(56, H / 2 + 80, "CHAPITRE 1")
    text(c, "Titre du chapitre", 56, H / 2 + 30, 480, "Titre", 44, INK)
    text(c, "Une phrase qui dit ce que le lecteur saura faire à la fin de ce chapitre.", 56, H / 2 - 20, 440, "Texte", 15, MUTED)
    c.showPage()
    # Page de texte
    bg(c, WHITE); y = text(c, "Titre de partie", 56, H - 90, 480, "TitreB", 22, INK)
    para = "Écris ici ton texte. Garde des paragraphes courts, de trois à cinq lignes, pour que la lecture reste agréable sur téléphone. Une idée par paragraphe."
    for _ in range(3):
        y = text(c, para, 56, y - 12, 483, "Texte", 13, INK) - 6
    c.setFillColor(BUTTER); c.roundRect(56, y - 90, 483, 80, 10, stroke=0, fill=1)
    text(c, "À retenir : mets ici l'idée la plus importante de la page.", 76, y - 40, 440, "TexteB", 14, AMBER)
    footer(c, 4); c.showPage()
    # Page de fin
    bg(c, CREAM); text(c, "Merci de m'avoir lu", 56, H - 220, 480, "Titre", 40, INK)
    text(c, "Dis ici à ton lecteur quoi faire ensuite : ton autre produit, ton compte TikTok ou ton contact WhatsApp.", 56, H - 270, 440, "Texte", 15, MUTED)
    c.save()


covers(); socials(); layout()

# Aperçus : première page en JPEG léger pour la page Ressources.
for f in sorted(os.listdir(OUT)):
    if f.endswith(".pdf"):
        base = os.path.join(PREV, f[:-4])
        subprocess.run(["pdftoppm", "-jpeg", "-r", "60", "-f", "1", "-l", "1", "-singlefile", os.path.join(OUT, f), base], check=True)
        subprocess.run(["convert", base + ".jpg", "-resize", "480x", "-quality", "78", "-strip", base + ".jpg"], check=True)
print("ok")

import { randomBytes } from "node:crypto";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { safeFileName, storageDriver, writeToDisk } from "@/lib/storage.ts";

/**
 * Envoi d'un fichier sur le disque du serveur (mode « disk »).
 * PUT /api/fichiers/disque?produit=<id>&nom=<nom du fichier>, avec le fichier brut dans le corps.
 * Le produit doit appartenir au créateur connecté.
 */
export async function PUT(req: Request) {
  if (storageDriver() !== "disk") return Response.json({ error: "Envoi sur disque désactivé." }, { status: 404 });
  const user = await currentUser();
  if (!user) return Response.json({ error: "Connecte-toi pour envoyer un fichier." }, { status: 401 });
  const url = new URL(req.url);
  const productId = url.searchParams.get("produit") ?? "";
  const name = safeFileName(url.searchParams.get("nom") ?? "");
  const product = await one`select id from products where id = ${productId} and creator_id = ${user.id}`;
  if (!product) return Response.json({ error: "Produit introuvable." }, { status: 404 });
  if (!req.body) return Response.json({ error: "Fichier vide." }, { status: 400 });

  // « images » : image d'une page de vente (servie publiquement par /api/images), jamais un fichier vendu.
  const dossier = url.searchParams.get("dossier");
  const isImage = dossier === "images";
  if (isImage && !/\.(jpe?g|png|webp|gif|avif)$/i.test(name)) return Response.json({ error: "Image attendue (jpg, png, webp, gif, avif)." }, { status: 400 });
  // « extrait » : extrait gratuit, téléchargeable par les visiteurs de la page (servi par /api/extrait).
  const sub = isImage ? "images/" : dossier === "extrait" ? "extrait/" : "";
  const pathname = `produits/${user.id}/${productId}/${sub}${randomBytes(6).toString("hex")}-${name}`;
  try {
    const size = await writeToDisk(pathname, req.body);
    return Response.json({ pathname, size });
  } catch (e) {
    // Seuls nos propres messages sont montrés ; une erreur technique reste dans les journaux du serveur.
    const shown = new Set(["Fichier trop lourd (2 Go maximum).", "Chemin de fichier invalide."]);
    const message = e instanceof Error && shown.has(e.message) ? e.message : "Envoi refusé. Réessaie dans un instant.";
    if (!(e instanceof Error && shown.has(e.message))) console.error("envoi de fichier refusé", e instanceof Error ? e.name : "erreur");
    return Response.json({ error: message }, { status: 400 });
  }
}

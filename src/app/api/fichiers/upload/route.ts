import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";

/**
 * Autorise le navigateur du créateur à envoyer un fichier directement dans le stockage privé Vercel Blob.
 * Le chemin doit être « produits/<id du créateur>/<id du produit>/… » et le produit doit lui appartenir.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname: string) => {
        const user = await currentUser();
        if (!user) throw new Error("Connecte-toi pour envoyer un fichier.");
        const [root, creatorId, productId] = pathname.split("/");
        if (root !== "produits" || creatorId !== user.id || !productId) throw new Error("Chemin de fichier invalide.");
        const product = await one`select id from products where id = ${productId} and creator_id = ${user.id}`;
        if (!product) throw new Error("Produit introuvable.");
        return {
          addRandomSuffix: true,
          maximumSizeInBytes: 2 * 1024 * 1024 * 1024,
          tokenPayload: JSON.stringify({ userId: user.id, productId }),
        };
      },
      // Le fichier est enregistré par le navigateur juste après l'envoi (action registerFile).
      onUploadCompleted: async () => {},
    });
    return Response.json(result);
  } catch (e) {
    // Seuls nos propres messages sont montrés ; une erreur technique reste dans les journaux du serveur.
    const shown = new Set(["Connecte-toi pour envoyer un fichier.", "Chemin de fichier invalide.", "Produit introuvable."]);
    const message = e instanceof Error && shown.has(e.message) ? e.message : "Envoi refusé. Réessaie dans un instant.";
    if (!(e instanceof Error && shown.has(e.message))) console.error("envoi de fichier refusé", e instanceof Error ? e.name : "erreur");
    return Response.json({ error: message }, { status: 400 });
  }
}

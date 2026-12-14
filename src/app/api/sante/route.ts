// État du site, pour vérifier la mise en ligne : base de données, stockage des fichiers et antivirus.
import { one } from "@/lib/db/index.ts";
import { storageDriver } from "@/lib/storage.ts";
import { antivirusAlive } from "@/lib/services/file-scan.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  let base = false;
  try {
    base = Boolean(await one<{ ok: number }>`select 1 as ok`);
  } catch (e) {
    console.error("[santé] base", e);
  }
  // null : pas d'antivirus ici (Vercel) ; false : branché mais muet (il charge ses listes au premier démarrage).
  const antivirus = await antivirusAlive().catch(() => false);
  return Response.json(
    { ok: base, base, stockage: storageDriver(), antivirus },
    { status: base ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

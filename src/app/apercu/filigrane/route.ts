// Aperçu interne : crée un petit PDF, y pose le filigrane et le renvoie (vérifie pdf-lib en ligne). 404 en production.
import { demoPagesAllowed } from "@/lib/demo/allowed.ts";
import { stampPdf } from "@/lib/services/watermark.ts";
import { watermarkLine } from "@/lib/core/watermark-text.ts";

export async function GET() {
  if (!demoPagesAllowed()) return new Response("Introuvable", { status: 404 });
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= 2; i++) doc.addPage([595, 842]).drawText(`Exemple de page ${i}`, { x: 60, y: 760, size: 20, font });
  const line = watermarkLine({ name: "Exemple Acheteur", email: "acheteur@exemple.com", reference: "MK-APERCU", date: new Date() });
  const stamped = await stampPdf(await doc.save(), line);
  if (!stamped) return new Response("Filigrane impossible", { status: 500 });
  return new Response(stamped as unknown as BodyInit, { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store", "X-Filigrane": "ok" } });
}

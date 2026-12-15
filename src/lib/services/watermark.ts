import "server-only";
import { WATERMARK_MAX_BYTES } from "../core/watermark-text.ts";

/**
 * Ajoute en bas de chaque page une ligne discrète au nom de l'acheteur, et le note dans les propriétés du PDF.
 * Renvoie null si le PDF ne peut pas être modifié (protégé par mot de passe, abîmé, trop lourd) : on livre alors l'original.
 */
export async function stampPdf(bytes: Uint8Array, line: string, mark?: string): Promise<Uint8Array | null> {
  if (bytes.byteLength > WATERMARK_MAX_BYTES) return null;
  try {
    const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      if (mark) {
        // En travers de la page, très pâle : ne gêne pas la lecture, mais reste sur une photo ou une capture.
        const diag = Math.hypot(width, height);
        let ms = 28;
        while (ms > 10 && font.widthOfTextAtSize(mark, ms) > diag * 0.7) ms -= 1;
        const mw = font.widthOfTextAtSize(mark, ms);
        const angle = Math.atan2(height, width);
        page.drawText(mark, {
          x: width / 2 - (mw / 2) * Math.cos(angle),
          y: height / 2 - (mw / 2) * Math.sin(angle),
          size: ms, font, color: rgb(0.5, 0.5, 0.5), opacity: 0.12, rotate: degrees((angle * 180) / Math.PI),
        });
      }
      let size = 7;
      while (size > 4 && font.widthOfTextAtSize(line, size) > width - 24) size -= 0.5;
      const w = font.widthOfTextAtSize(line, size);
      page.drawText(line, { x: Math.max(12, (width - w) / 2), y: 8, size, font, color: rgb(0.45, 0.45, 0.45), opacity: 0.85 });
    }
    doc.setSubject(line);
    doc.setKeywords(["Maketia", line]);
    return await doc.save({ useObjectStreams: true });
  } catch (e) {
    console.error("[filigrane]", e instanceof Error ? e.message : e);
    return null;
  }
}

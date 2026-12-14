import { PDFDocument, PDFTextField, StandardFonts } from "pdf-lib";

/**
 * Livre personnalisé : le prénom tapé par l'acheteur au paiement est écrit dans le PDF du créateur.
 * Le créateur place, partout où le prénom doit apparaître, un champ de texte nommé « prenom »
 * (ou prenom2, prenom_page3…). Maketia remplit ces champs puis les aplatit : le prénom fait partie de la page.
 */
export const NAME_FIELD = /^pr[ée]nom/i;

/** Prénom accepté : la même règle qu'au paiement. */
export { cleanPersonalName as cleanName } from "./made-to-order.ts";

/** Caractères que la police intégrée sait écrire (alphabet latin, accents français). */
function toWinAnsi(v: string): string {
  return v.replace(/’/g, "'").normalize("NFC").replace(/[^\x20-\x7e -ÿŒœŸ]/g, (c) => c.normalize("NFD").replace(/[^\x20-\x7e]/g, ""));
}

/** Nombre de champs « prenom » dans un PDF (0 : le livre n'est pas prêt pour la personnalisation). */
export async function countNameFields(pdf: Uint8Array): Promise<number> {
  try {
    const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
    return doc.getForm().getFields().filter((f) => f instanceof PDFTextField && NAME_FIELD.test(f.getName())).length;
  } catch {
    return 0;
  }
}

/** Écrit le prénom dans tous les champs « prenom » et aplatit le formulaire. null si le PDF n'en contient aucun. */
export async function fillName(pdf: Uint8Array, name: string): Promise<Uint8Array | null> {
  const doc = await PDFDocument.load(pdf, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields().filter((f): f is PDFTextField => f instanceof PDFTextField && NAME_FIELD.test(f.getName()));
  if (!fields.length) return null;
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const value = toWinAnsi(name);
  for (const f of fields) {
    f.setText(value);
    f.updateAppearances(font);
  }
  form.flatten();
  return doc.save();
}

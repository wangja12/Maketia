// Liens WhatsApp gratuits (tests/whatsapp.test.ts) : wa.me ouvre WhatsApp avec un message pré-rempli,
// sans l'API payante de Meta. La personne appuie elle-même sur Envoyer.

/** Garde les chiffres d'un numéro ; ajoute 225 à un numéro ivoirien à 10 chiffres. null s'il est inutilisable. */
export function waPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("0")) d = `225${d}`;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export function waLink(text: string, phone?: string | null): string {
  const to = waPhone(phone ?? null);
  return `https://wa.me/${to ?? ""}?text=${encodeURIComponent(text.slice(0, 1500))}`;
}

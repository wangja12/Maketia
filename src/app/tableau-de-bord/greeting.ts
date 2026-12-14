/** « Bonjour » ou « Bonsoir » selon l'heure d'Abidjan, et un prénom court. */
export function greeting(now = new Date()): string {
  const h = now.getUTCHours();
  return h >= 5 && h < 18 ? "Bonjour" : "Bonsoir";
}

export function shortName(displayName: string | null | undefined, email: string): string {
  const n = (displayName ?? "").trim().split(/\s+/)[0];
  if (n) return n;
  const local = email.split("@")[0].split(/[._+-]/)[0] ?? "";
  return local ? local[0].toUpperCase() + local.slice(1) : "";
}

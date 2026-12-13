import "server-only";
// Lecture des variables d'environnement, avec un message clair quand l'une manque.
// Ne jamais importer ce fichier dans un composant client : il contient des secrets.

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

export function envOptional(name: string): string | null {
  return process.env[name] || null;
}

export function envFlag(name: string): boolean {
  return process.env[name] === "true";
}

/**
 * Adresse publique du site. Sur Vercel sans NEXT_PUBLIC_SITE_URL, on prend l'adresse fournie par Vercel
 * (domaine de production, ou adresse de la branche pour une prévisualisation).
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${vercelHost}`;
  return "http://localhost:3000";
}

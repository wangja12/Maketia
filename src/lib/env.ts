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

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

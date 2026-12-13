import "server-only";

/**
 * Accès à la base Postgres, avec deux pilotes au choix :
 * - « neon » : par HTTP, adapté aux fonctions Vercel (base Neon) ;
 * - « postgres » : connexion classique, pour notre propre serveur (Postgres dans Docker).
 * DB_DRIVER choisit le pilote ; sans elle, une adresse en .neon.tech prend « neon », toute autre « postgres ».
 *
 * Toutes les requêtes passent par des modèles balisés : les valeurs sont toujours envoyées
 * en paramètres, jamais collées dans le texte SQL.
 * Il n'y a pas de sécurité par ligne : chaque requête qui touche aux données d'un créateur
 * ou d'un acheteur filtre elle-même sur l'identifiant de la session.
 */

type Runner = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

let runner: Promise<Runner> | null = null;

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("Variable d'environnement manquante : DATABASE_URL.");
  return url;
}

export function databaseDriver(url = databaseUrl()): "neon" | "postgres" {
  const forced = process.env.DB_DRIVER;
  if (forced === "neon" || forced === "postgres") return forced;
  try {
    return new URL(url).hostname.endsWith(".neon.tech") ? "neon" : "postgres";
  } catch {
    return "postgres";
  }
}

async function makeRunner(): Promise<Runner> {
  const url = databaseUrl();
  if (databaseDriver(url) === "neon") {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    return (strings, ...values) => sql(strings, ...values) as Promise<unknown[]>;
  }
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: Number(process.env.DB_POOL_MAX || 10), idle_timeout: 30, prepare: true });
  return (strings, ...values) => sql(strings, ...(values as never[])) as unknown as Promise<unknown[]>;
}

/** Exécute une requête et renvoie toutes les lignes. */
export async function q<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
  if (!runner) runner = makeRunner();
  const run = await runner;
  return [...(await run(strings, ...values))] as T[];
}

/** Exécute une requête et renvoie la première ligne, ou null. */
export async function one<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T | null> {
  const rows = await q<T>(strings, ...values);
  return rows[0] ?? null;
}

/** Postgres renvoie parfois les dates en texte, parfois en Date : on normalise. */
export function toDate(v: unknown): Date {
  return v instanceof Date ? v : new Date(String(v));
}

export function iso(v: unknown): string | null {
  return v == null ? null : toDate(v).toISOString();
}

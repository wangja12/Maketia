import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Accès à la base Neon (Postgres), par HTTP : adapté aux fonctions Vercel.
 * Toutes les requêtes passent par des modèles balisés : les valeurs sont toujours envoyées
 * en paramètres, jamais collées dans le texte SQL.
 *
 * Il n'y a pas de sécurité par ligne : chaque requête qui touche aux données d'un créateur
 * ou d'un acheteur filtre elle-même sur l'identifiant de la session.
 */

let client: NeonQueryFunction<false, false> | null = null;

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("Variable d'environnement manquante : DATABASE_URL (base Neon reliée au projet Vercel).");
  return url;
}

function sqlClient(): NeonQueryFunction<false, false> {
  if (!client) client = neon(databaseUrl());
  return client;
}

/** Exécute une requête et renvoie toutes les lignes. */
export async function q<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
  return (await sqlClient()(strings, ...values)) as T[];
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

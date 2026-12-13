// Applique db/schema.sql sur la base : avant chaque build sur Vercel, au démarrage sur notre serveur.
// Sans DATABASE_URL (par exemple sur une machine sans base), on passe simplement.
import { readFile } from "node:fs/promises";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.log("[migrate] Pas de DATABASE_URL : schéma non appliqué.");
  process.exit(0);
}

let driver = process.env.DB_DRIVER;
if (driver !== "neon" && driver !== "postgres") {
  try {
    driver = new URL(url).hostname.endsWith(".neon.tech") ? "neon" : "postgres";
  } catch {
    driver = "postgres";
  }
}

const text = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = text
  .split(/^;\s*$/m)
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

if (driver === "neon") {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  for (const statement of statements) await sql.query(statement);
} else {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    for (const statement of statements) await sql.unsafe(statement);
  } finally {
    await sql.end();
  }
}
console.log(`[migrate] Schéma appliqué (${statements.length} instructions, pilote ${driver}).`);

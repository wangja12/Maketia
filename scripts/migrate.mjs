// Applique db/schema.sql sur la base Neon avant chaque build.
// Sans DATABASE_URL (par exemple sur une machine sans base), on passe simplement.
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.log("[migrate] Pas de DATABASE_URL : schéma non appliqué.");
  process.exit(0);
}

const text = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = text
  .split(/^;\s*$/m)
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

const sql = neon(url);
for (const statement of statements) {
  await sql.query(statement);
}
console.log(`[migrate] Schéma appliqué (${statements.length} instructions).`);

import "server-only";
// Point d'entrée HTTP du serveur MCP : authentification par clé personnelle, limite d'appels, JSON-RPC.

import { one, q } from "../db/index.ts";
import { looksLikeToken, tokenHash } from "../core/apitoken.ts";
import { handleMessage } from "../core/mcp.ts";
import { mcpServer } from "./mcp-tools.ts";
import { overLimit } from "./ratelimit.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id, Accept",
  "Access-Control-Max-Age": "86400",
};
const MAX_BODY = 4_400_000; // fichiers de 3 Mo en base64, sous la limite de 4,5 Mo de Vercel

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CORS, ...extra },
  });
}

const rpcError = (code: number, message: string, status: number, extra?: Record<string, string>) =>
  json({ jsonrpc: "2.0", id: null, error: { code, message } }, status, extra);

/** Créateur à qui appartient la clé, ou null si elle est inconnue ou révoquée. */
export async function creatorForToken(token: string | null): Promise<{ tokenId: string; creatorId: string } | null> {
  if (!token || !looksLikeToken(token)) return null;
  const row = await one<{ id: string; creator_id: string; stale: boolean }>`
    select id, creator_id, (last_used_at is null or last_used_at < now() - interval '5 minutes') as stale
    from api_tokens where token_hash = ${await tokenHash(token)} and revoked_at is null`;
  if (!row) return null;
  if (row.stale) await q`update api_tokens set last_used_at = now() where id = ${row.id}`;
  return { tokenId: row.id, creatorId: row.creator_id };
}

export function mcpOptions(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/** Pas de flux d'événements côté serveur : GET n'est pas pris en charge (autorisé par le protocole). */
export function mcpGet(): Response {
  return new Response("Serveur MCP de Maketia : envoie tes requêtes en POST.", { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
}

export async function mcpPost(req: Request, token: string | null): Promise<Response> {
  const auth = await creatorForToken(token);
  if (!auth) {
    return rpcError(-32001, "Clé Maketia manquante, inconnue ou révoquée. Crée une clé dans Maketia, Réglages, « Connecter ton IA ».", 401, {
      "WWW-Authenticate": 'Bearer realm="maketia"',
    });
  }
  if (await overLimit("mcp", auth.tokenId, 300, 60)) {
    return rpcError(-32002, "Trop d'appels avec cette clé : réessaie dans quelques minutes.", 429, { "Retry-After": "300" });
  }
  const text = await req.text();
  if (text.length > MAX_BODY) return rpcError(-32600, "Requête trop grande.", 413);
  let msg: unknown;
  try {
    msg = JSON.parse(text);
  } catch {
    return rpcError(-32700, "JSON illisible.", 400);
  }
  if (Array.isArray(msg)) return rpcError(-32600, "Les lots de requêtes ne sont pas pris en charge : envoie un message à la fois.", 400);
  try {
    const res = await handleMessage(msg, mcpServer(auth.creatorId));
    if (!res) return new Response(null, { status: 202, headers: CORS });
    return json(res);
  } catch (e) {
    console.error("[mcp]", e);
    const id = msg && typeof msg === "object" && "id" in msg ? (msg as { id: unknown }).id : null;
    return json({ jsonrpc: "2.0", id: typeof id === "string" || typeof id === "number" ? id : null, error: { code: -32603, message: "Erreur interne de Maketia." } }, 500);
  }
}

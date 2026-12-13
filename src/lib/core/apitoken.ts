// Clés d'accès personnelles des créateurs, pour brancher leur IA sur le serveur MCP de Maketia.
// La clé n'est montrée qu'une fois ; la base ne garde que son empreinte SHA-256 et ses premiers caractères.

export const TOKEN_PREFIX = "mkt_";
const TOKEN_RE = /^mkt_[A-Za-z0-9_-]{43}$/;

function base64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Nouvelle clé : « mkt_ » suivi de 32 octets aléatoires (256 bits). */
export function newToken(): string {
  return TOKEN_PREFIX + base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export function looksLikeToken(v: string): boolean {
  return TOKEN_RE.test(v);
}

export async function tokenHash(token: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Début de la clé, affiché dans les réglages pour la reconnaître (« mkt_Ab3d… »). */
export function tokenHint(token: string): string {
  return token.slice(0, 10);
}

/** Lit la clé dans l'en-tête « Authorization: Bearer … ». */
export function bearer(header: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return m ? m[1] : null;
}

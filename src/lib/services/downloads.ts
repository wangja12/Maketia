import "server-only";
import { signToken, verifyToken, type TokenPayload } from "../core/tokens.ts";
import { env, siteUrl } from "../env.ts";

export interface DownloadClaims extends TokenPayload {
  g: string; // accès (access grant)
  f: string; // fichier
}

export async function downloadLink(grantId: string, fileId: string, ttlHours: number): Promise<string> {
  const token = await signToken(
    { exp: Math.floor(Date.now() / 1000) + ttlHours * 3600, g: grantId, f: fileId },
    env("DOWNLOAD_TOKEN_SECRET"),
  );
  return `${siteUrl()}/api/download/${token}`;
}

export async function readDownloadToken(token: string): Promise<DownloadClaims | null> {
  return verifyToken<DownloadClaims>(token, env("DOWNLOAD_TOKEN_SECRET"));
}

// Serveur MCP de Maketia, clé dans l'adresse (pour les IA qui ne savent pas envoyer d'en-tête, comme Claude ou ChatGPT).
import { bearer } from "@/lib/core/apitoken.ts";
import { mcpGet, mcpOptions, mcpPost } from "@/lib/services/mcp-http.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request, { params }: { params: Promise<{ cle: string }> }) {
  const { cle } = await params;
  return mcpPost(req, bearer(req.headers.get("authorization")) ?? cle);
}
export const GET = mcpGet;
export const OPTIONS = mcpOptions;

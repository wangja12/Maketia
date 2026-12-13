// Serveur MCP de Maketia. Clé dans l'en-tête « Authorization: Bearer mkt_… ».
import { bearer } from "@/lib/core/apitoken.ts";
import { mcpGet, mcpOptions, mcpPost } from "@/lib/services/mcp-http.ts";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export function POST(req: Request) {
  return mcpPost(req, bearer(req.headers.get("authorization")));
}
export const GET = mcpGet;
export const OPTIONS = mcpOptions;

// Protocole MCP (Model Context Protocol) côté serveur, en JSON-RPC 2.0, sans état :
// chaque requête HTTP POST porte un message, la réponse est un JSON (transport « Streamable HTTP »).
// Ce fichier ne touche ni à la base ni au réseau : les outils sont fournis par l'appelant.

export const MCP_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

export interface ToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
}

export interface ToolResult {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpServer {
  name: string;
  title: string;
  version: string;
  instructions: string;
  tools: ToolDef[];
  call(name: string, args: Record<string, unknown>): Promise<ToolResult>;
}

/** Erreur prévue d'un outil (donnée invalide, limite atteinte…) : renvoyée à l'IA comme résultat en erreur. */
export class ToolError extends Error {}

type Id = string | number;
export interface RpcResponse {
  jsonrpc: "2.0";
  id: Id | null;
  result?: unknown;
  error?: { code: number; message: string };
}

const err = (id: Id | null, code: number, message: string): RpcResponse => ({ jsonrpc: "2.0", id, error: { code, message } });

export function textResult(data: unknown, isError = false): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data, null, 2);
  const res: ToolResult = { content: [{ type: "text", text }] };
  if (!isError && data && typeof data === "object" && !Array.isArray(data)) res.structuredContent = data as Record<string, unknown>;
  if (isError) res.isError = true;
  return res;
}

export function negotiateVersion(requested: unknown): string {
  return typeof requested === "string" && (MCP_VERSIONS as readonly string[]).includes(requested) ? requested : MCP_VERSIONS[0];
}

/**
 * Traite un message JSON-RPC. Renvoie la réponse, ou null pour une notification (pas de réponse attendue).
 */
export async function handleMessage(msg: unknown, server: McpServer): Promise<RpcResponse | null> {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) return err(null, -32600, "Requête invalide.");
  const m = msg as { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
  const isNotification = !("id" in m);
  const id = typeof m.id === "string" || typeof m.id === "number" ? m.id : null;
  if (m.jsonrpc !== "2.0" || typeof m.method !== "string" || (!isNotification && id === null)) {
    return isNotification ? null : err(id, -32600, "Requête invalide.");
  }
  if (isNotification) return null;
  const params = (m.params && typeof m.params === "object" ? m.params : {}) as Record<string, unknown>;

  switch (m.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: negotiateVersion(params.protocolVersion),
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: server.name, title: server.title, version: server.version },
          instructions: server.instructions,
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: server.tools } };
    case "tools/call": {
      const name = params.name;
      if (typeof name !== "string" || !server.tools.some((t) => t.name === name)) return err(id, -32602, `Outil inconnu : ${String(name)}.`);
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
      try {
        return { jsonrpc: "2.0", id, result: await server.call(name, args) };
      } catch (e) {
        if (e instanceof ToolError) return { jsonrpc: "2.0", id, result: textResult(e.message, true) };
        throw e;
      }
    }
    case "resources/list":
      return { jsonrpc: "2.0", id, result: { resources: [] } };
    case "prompts/list":
      return { jsonrpc: "2.0", id, result: { prompts: [] } };
    default:
      return err(id, -32601, `Méthode inconnue : ${m.method}.`);
  }
}

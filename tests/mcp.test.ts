import { test } from "node:test";
import assert from "node:assert/strict";
import { bearer, looksLikeToken, newToken, tokenHash, tokenHint } from "../src/lib/core/apitoken.ts";
import { checkCode, codeCsp, fillPlaceholders, sandboxDocument, stripWrappers } from "../src/lib/core/codepage.ts";
import { handleMessage, negotiateVersion, ToolError, type McpServer } from "../src/lib/core/mcp.ts";

test("clés : format, empreinte, en-tête", async () => {
  const k = newToken();
  assert.ok(looksLikeToken(k));
  assert.notEqual(k, newToken());
  assert.equal((await tokenHash(k)).length, 64);
  assert.equal(tokenHint(k).length, 10);
  assert.equal(bearer(`Bearer ${k}`), k);
  assert.equal(bearer("Basic abc"), null);
  assert.ok(!looksLikeToken("mkt_court"));
  assert.ok(!looksLikeToken(`mkt_${"a".repeat(42)}/`));
});

const ok = '<h1>{{titre}}</h1><button data-maketia="acheter">{{bouton}}</button>';

test("code libre : contrôles", () => {
  assert.deepEqual(checkCode(ok), []);
  assert.ok(checkCode("<h1>Sans bouton</h1>").some((e) => e.includes("bouton d'achat")));
  assert.ok(checkCode(ok + '<form><input name="tel"></form>').some((e) => e.includes("formulaire")));
  assert.ok(checkCode(ok + '<iframe src="x"></iframe>').some((e) => e.includes("cadre")));
  assert.ok(checkCode(ok + "<p>Témoignage de Awa</p>").includes("témoignage inventé"));
  assert.ok(checkCode(ok + "<p>Déjà 500 clients</p>").includes("nombre de clients inventé"));
  assert.deepEqual(checkCode('<a href="#acheter">Acheter</a>'), []);
  assert.ok(checkCode("x".repeat(200_001) + ok).some((e) => e.includes("dépasse")));
});

test("code libre : variables échappées et document isolé", () => {
  const out = fillPlaceholders("<b>{{titre}}</b> {{prix}} {{inconnue}}", { titre: '<script>"x"</script>', prix: "5 000 FCFA", bouton: "Go" });
  assert.equal(out, "<b>&lt;script&gt;&quot;x&quot;&lt;/script&gt;</b> 5 000 FCFA {{inconnue}}");
  assert.equal(stripWrappers("<!DOCTYPE html><html><head><title>t</title></head><body class=a>x</body></html>"), "<title>t</title>x");
  const csp = codeCsp("https://maketia.app/");
  assert.ok(csp.includes("connect-src 'none'"));
  assert.ok(csp.includes("img-src data: blob: https://maketia.app"));
  const doc = sandboxDocument(ok, { titre: "Excel", prix: "5 000 FCFA", bouton: "Je commence" }, "https://maketia.app");
  assert.ok(doc.indexOf("Content-Security-Policy") < doc.indexOf("<h1>"));
  assert.ok(doc.includes("<h1>Excel</h1>"));
});

const server: McpServer = {
  name: "t",
  title: "T",
  version: "1",
  instructions: "i",
  tools: [{ name: "echo", title: "Echo", description: "d", inputSchema: { type: "object" } }],
  async call(name, args) {
    if (args.fail) throw new ToolError("refusé");
    return { content: [{ type: "text", text: JSON.stringify(args) }] };
  },
};

test("MCP : initialisation, liste, appel, erreurs", async () => {
  const init = await handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }, server);
  assert.equal((init!.result as { protocolVersion: string }).protocolVersion, "2025-03-26");
  assert.equal(negotiateVersion("1999-01-01"), "2025-06-18");
  assert.equal(await handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }, server), null);
  const list = await handleMessage({ jsonrpc: "2.0", id: "a", method: "tools/list" }, server);
  assert.equal((list!.result as { tools: unknown[] }).tools.length, 1);
  const call = await handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "echo", arguments: { x: 1 } } }, server);
  assert.deepEqual(call!.result, { content: [{ type: "text", text: '{"x":1}' }] });
  const refused = await handleMessage({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "echo", arguments: { fail: true } } }, server);
  assert.equal((refused!.result as { isError: boolean }).isError, true);
  const unknown = await handleMessage({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "rien" } }, server);
  assert.equal(unknown!.error!.code, -32602);
  assert.equal((await handleMessage({ jsonrpc: "2.0", id: 5, method: "inconnue" }, server))!.error!.code, -32601);
  assert.equal((await handleMessage({ id: 6, method: "ping" }, server))!.error!.code, -32600);
  assert.equal((await handleMessage("x", server))!.error!.code, -32600);
});

import { decodeBase64, sniffImage } from "../src/lib/core/upload.ts";

test("envois de l'IA : base64 et vrai type d'image", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const b64 = btoa(String.fromCharCode(...png));
  assert.deepEqual(decodeBase64(b64), png);
  assert.deepEqual(decodeBase64(`data:image/png;base64,${b64}`), png);
  assert.equal(decodeBase64("pas du base64 !"), null);
  assert.equal(sniffImage(png)?.ext, "png");
  assert.equal(sniffImage(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ext, "jpg");
  assert.equal(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>")), null);
});

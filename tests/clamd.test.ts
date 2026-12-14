import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { clamScan, parseClamReply } from "../src/lib/core/clamd.ts";

test("lecture des réponses de clamd", () => {
  assert.deepEqual(parseClamReply("stream: OK\0"), { verdict: "clean" });
  assert.deepEqual(parseClamReply("stream: Win.Test.EICAR_HDB-1 FOUND\0"), { verdict: "infected", signature: "Win.Test.EICAR_HDB-1" });
  assert.equal(parseClamReply("INSTREAM size limit exceeded. ERROR\0").verdict, "error");
});

/** Faux clamd : relit le flux INSTREAM et répond FOUND si le contenu contient « EICAR ». */
function fakeClamd(): Promise<{ port: number; close: () => void; received: () => Buffer }> {
  let got = Buffer.alloc(0);
  const server = net.createServer((s) => {
    let buf = Buffer.alloc(0);
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      const cmd = "zINSTREAM\0";
      if (buf.length < cmd.length) return;
      let i = cmd.length;
      const parts: Buffer[] = [];
      while (buf.length >= i + 4) {
        const n = buf.readUInt32BE(i);
        if (n === 0) {
          got = Buffer.concat(parts);
          s.end(got.includes("EICAR") ? "stream: Eicar-Test-Signature FOUND\0" : "stream: OK\0");
          return;
        }
        if (buf.length < i + 4 + n) return;
        parts.push(buf.subarray(i + 4, i + 4 + n));
        i += 4 + n;
      }
    });
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ port: (server.address() as net.AddressInfo).port, close: () => server.close(), received: () => got })));
}

async function* chunks(...parts: string[]) {
  for (const p of parts) yield new TextEncoder().encode(p);
}

test("analyse en flux : sain, puis virus de test", async () => {
  const srv = await fakeClamd();
  try {
    let seen = 0;
    const clean = await clamScan(chunks("bonjour ", "le monde"), { host: "127.0.0.1", port: srv.port, timeoutMs: 3000, onChunk: (c) => (seen += c.byteLength) });
    assert.deepEqual(clean, { verdict: "clean" });
    assert.equal(seen, 16);
    assert.equal(srv.received().toString(), "bonjour le monde");
    const bad = await clamScan(chunks("X5O!P%@AP EICAR test"), { host: "127.0.0.1", port: srv.port, timeoutMs: 3000 });
    assert.deepEqual(bad, { verdict: "infected", signature: "Eicar-Test-Signature" });
  } finally {
    srv.close();
  }
});

test("antivirus injoignable : erreur, jamais « sain »", async () => {
  const r = await clamScan(chunks("x"), { host: "127.0.0.1", port: 1, timeoutMs: 2000 });
  assert.equal(r.verdict, "error");
});

import { clamPing, eicarSample } from "../src/lib/core/clamd.ts";

test("fichier de test EICAR reconstitué à l'identique (68 octets)", () => {
  const s = new TextDecoder().decode(eicarSample());
  assert.equal(s.length, 68);
  assert.ok(s.startsWith("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR"));
});

test("ping de l'antivirus", async () => {
  const server = net.createServer((s) => s.on("data", () => s.end("PONG\0")));
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    assert.equal(await clamPing({ host: "127.0.0.1", port: (server.address() as net.AddressInfo).port, timeoutMs: 2000 }), true);
    assert.equal(await clamPing({ host: "127.0.0.1", port: 1, timeoutMs: 2000 }), false);
  } finally {
    server.close();
  }
});

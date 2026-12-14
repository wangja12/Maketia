import net from "node:net";

/**
 * Client minimal de clamd, le moteur de l'antivirus libre ClamAV, qui tourne à côté du site sur notre serveur.
 * Le fichier lui est envoyé en flux (commande INSTREAM) : rien n'est jamais exécuté, ni chez nous ni chez lui.
 * Réponses : « stream: OK » (sain) ou « stream: <nom du virus> FOUND ».
 */
export type ClamResult = { verdict: "clean" } | { verdict: "infected"; signature: string } | { verdict: "error"; detail: string };

export function parseClamReply(reply: string): ClamResult {
  const r = reply.replace(/\0/g, "").trim();
  if (/^stream: OK$/.test(r)) return { verdict: "clean" };
  const found = /^stream: (.+) FOUND$/.exec(r);
  if (found) return { verdict: "infected", signature: found[1] };
  return { verdict: "error", detail: r || "réponse vide" };
}

export async function clamScan(
  chunks: AsyncIterable<Uint8Array>,
  opts: { host: string; port: number; timeoutMs: number; onChunk?: (c: Uint8Array) => void },
): Promise<ClamResult> {
  return new Promise<ClamResult>((resolve) => {
    let reply = "";
    let settled = false;
    const done = (r: ClamResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      sock.destroy();
      resolve(r);
    };
    const sock = net.connect({ host: opts.host, port: opts.port });
    const timer = setTimeout(() => done({ verdict: "error", detail: "délai dépassé" }), opts.timeoutMs);
    sock.on("data", (d) => {
      reply += d.toString("utf8");
      if (reply.includes("\0")) done(parseClamReply(reply));
    });
    sock.on("error", (e) => done({ verdict: "error", detail: e.message }));
    sock.on("close", () => done(reply ? parseClamReply(reply) : { verdict: "error", detail: "connexion fermée" }));
    const write = (b: Uint8Array) =>
      new Promise<void>((ok, ko) => {
        if (settled) return ko(new Error("arrêté"));
        sock.write(b, (err) => (err ? ko(err) : ok()));
      });
    sock.once("connect", async () => {
      try {
        await write(Buffer.from("zINSTREAM\0"));
        for await (const chunk of chunks) {
          opts.onChunk?.(chunk);
          // Morceaux de 1 Mo au plus, chacun précédé de sa longueur sur 4 octets.
          for (let i = 0; i < chunk.byteLength; i += 1024 * 1024) {
            const part = chunk.subarray(i, i + 1024 * 1024);
            const len = Buffer.alloc(4);
            len.writeUInt32BE(part.byteLength);
            await write(len);
            await write(part);
          }
        }
        await write(Buffer.alloc(4)); // longueur 0 : fin du fichier
      } catch (e) {
        // clamd a pu répondre et fermer avant la fin (fichier trop gros) : on garde sa réponse.
        if (!reply) done({ verdict: "error", detail: e instanceof Error ? e.message : "envoi interrompu" });
      }
    });
  });
}

/** L'antivirus répond-il ? (commande PING, réponse PONG) */
export async function clamPing(opts: { host: string; port: number; timeoutMs: number }): Promise<boolean> {
  return new Promise((resolve) => {
    const sock = net.connect({ host: opts.host, port: opts.port });
    let reply = "";
    const end = (ok: boolean) => {
      clearTimeout(timer);
      sock.destroy();
      resolve(ok);
    };
    const timer = setTimeout(() => end(false), opts.timeoutMs);
    sock.on("connect", () => sock.write("zPING\0"));
    sock.on("data", (d) => {
      reply += d.toString("utf8");
      if (reply.includes("\0")) end(reply.replace(/\0/g, "").trim() === "PONG");
    });
    sock.on("error", () => end(false));
    sock.on("close", () => end(reply.replace(/\0/g, "").trim() === "PONG"));
  });
}

/**
 * Fichier de test standard des antivirus (EICAR), inoffensif, reconstitué ici pour ne pas figurer tel quel
 * dans le code. Sert à vérifier, le jour de la mise en ligne, que l'antivirus bloque bien un fichier suspect.
 */
export function eicarSample(): Uint8Array {
  const parts = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS", "-TEST-FILE!$H+H*"];
  return new TextEncoder().encode(parts.join(""));
}

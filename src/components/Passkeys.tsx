"use client";
// Boutons des clés d'accès : se connecter avec l'empreinte ou le visage, et ajouter une clé à son compte.
import { useEffect, useState } from "react";
import { FaFingerprint } from "react-icons/fa6";

const b64u = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

function useSupported() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(typeof window !== "undefined" && !!window.PublicKeyCredential), []);
  return ok;
}

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Erreur. Réessaie.");
  return data;
}

export function PasskeyLogin({ next }: { next: string }) {
  const supported = useSupported();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!supported) return null;
  return (
    <>
      <button
        type="button"
        className="button secondary passkey-btn"
        disabled={busy}
        onClick={async () => {
          setError(null);
          setBusy(true);
          try {
            const o = await post("/api/passkey/options", { mode: "login" });
            const cred = (await navigator.credentials.get({
              publicKey: { challenge: fromB64u(o.challenge), rpId: o.rpId, userVerification: o.userVerification, timeout: o.timeout },
            })) as PublicKeyCredential | null;
            if (!cred) throw new Error("Connexion annulée.");
            const r = cred.response as AuthenticatorAssertionResponse;
            const done = await post("/api/passkey/login", {
              id: cred.id,
              authenticatorData: b64u(r.authenticatorData),
              clientDataJSON: b64u(r.clientDataJSON),
              signature: b64u(r.signature),
              next,
            });
            window.location.href = done.next;
          } catch (e) {
            setError(e instanceof Error && e.name !== "NotAllowedError" ? e.message : "Connexion annulée ou aucune clé sur cet appareil.");
            setBusy(false);
          }
        }}
      >
        <FaFingerprint aria-hidden /> Avec une clé d'accès (empreinte ou visage)
      </button>
      {error && <p className="error small">{error}</p>}
    </>
  );
}

export function PasskeyAdd() {
  const supported = useSupported();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (!supported) return <p className="small muted">Ce navigateur ne prend pas en charge les clés d'accès.</p>;
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="passkey-btn"
        onClick={async () => {
          setMsg(null);
          setBusy(true);
          try {
            const o = await post("/api/passkey/options", { mode: "register" });
            const cred = (await navigator.credentials.create({
              publicKey: {
                challenge: fromB64u(o.challenge),
                rp: o.rp,
                user: { id: fromB64u(o.user.id), name: o.user.name, displayName: o.user.displayName },
                pubKeyCredParams: o.pubKeyCredParams,
                authenticatorSelection: o.authenticatorSelection,
                excludeCredentials: o.excludeCredentials.map((c: { id: string }) => ({ type: "public-key" as const, id: fromB64u(c.id) })),
                attestation: "none",
                timeout: o.timeout,
              },
            })) as PublicKeyCredential | null;
            if (!cred) throw new Error("Ajout annulé.");
            const r = cred.response as AuthenticatorAttestationResponse;
            await post("/api/passkey/register", {
              attestationObject: b64u(r.attestationObject),
              clientDataJSON: b64u(r.clientDataJSON),
              name: /Android/i.test(navigator.userAgent) ? "Téléphone Android" : /iPhone|iPad/i.test(navigator.userAgent) ? "iPhone ou iPad" : "Cet appareil",
            });
            setMsg({ ok: true, text: "Clé ajoutée. Tu pourras te connecter avec ton empreinte ou ton visage." });
            window.location.reload();
          } catch (e) {
            setMsg({ ok: false, text: e instanceof Error && e.name !== "NotAllowedError" ? e.message : "Ajout annulé." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <FaFingerprint aria-hidden /> Ajouter une clé d'accès sur cet appareil
      </button>
      {msg && <p className={msg.ok ? "notice" : "error"}>{msg.text}</p>}
    </>
  );
}

"use client";
// Entrée de l'espace acheteur : e-mail ou numéro de l'achat, puis le code reçu par e-mail.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { askCode, checkCode } from "./actions.ts";

export function BuyerLogin() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{ masked: string; ticket: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function ask(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await askCode(identifier);
      if (r.ok) setSent({ masked: r.masked, ticket: r.ticket });
      else setError(r.error);
    });
  }

  function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!sent) return;
    setError("");
    start(async () => {
      const r = await checkCode(sent.ticket, code);
      if (r.ok) router.refresh();
      else setError(r.error);
    });
  }

  return sent ? (
    <form onSubmit={verify} className="card buyer-login">
      <p style={{ marginTop: 0 }}>
        Si un achat existe, un code à 6 chiffres vient d'être envoyé à <b>{sent.masked}</b>. Pense à regarder dans les courriers indésirables.
      </p>
      <label htmlFor="code">Code reçu</label>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        required
        autoFocus
      />
      <button type="submit" disabled={pending} style={{ marginTop: 12, width: "100%" }}>{pending ? "Vérification…" : "Voir mes achats"}</button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="small muted">
        Rien reçu ? Regarde dans les courriers indésirables, ou{" "}
        <button type="button" className="linklike" onClick={() => { setSent(null); setCode(""); setError(""); }}>recommence</button>.
      </p>
    </form>
  ) : (
    <form onSubmit={ask} className="card buyer-login">
      <label htmlFor="identifier">Ton e-mail ou ton numéro de téléphone</label>
      <input
        id="identifier"
        value={identifier}
        onChange={(e) => setIdentifier(e.target.value)}
        placeholder="nom@gmail.com ou 07 07 00 00 00"
        autoComplete="email"
        required
        autoFocus
      />
      <p className="small muted">Celui que tu as donné au moment de payer.</p>
      <button type="submit" disabled={pending} style={{ width: "100%" }}>{pending ? "Recherche…" : "Recevoir mon code"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

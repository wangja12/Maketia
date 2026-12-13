"use client";
import { useState } from "react";
import { requestLinkAction } from "./actions.ts";

export function LoginForm({ next, initialEmail = "" }: { next: string; initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const res = await requestLinkAction(email, next);
    if (!res.ok) {
      setError(res.message);
      setState("error");
    } else {
      setState("sent");
    }
  }

  if (state === "sent") {
    return <p className="notice">C'est envoyé. Ouvre l'e-mail reçu à {email} et clique sur le lien pour te connecter. Il est valable 15 minutes.</p>;
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="email">Ton adresse e-mail</label>
      <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.com" />
      <p className="small muted">Tu recevras un lien de connexion. Pas de mot de passe à retenir.</p>
      <button type="submit" style={{ width: "100%" }} disabled={state === "sending"}>{state === "sending" ? "Envoi…" : "Recevoir mon lien"}</button>
      {state === "error" && <p className="error">{error}</p>}
    </form>
  );
}

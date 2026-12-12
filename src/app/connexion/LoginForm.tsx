"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser.ts";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const { error } = await browserClient().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setError(error.message);
      setState("error");
    } else {
      setState("sent");
    }
  }

  if (state === "sent") {
    return <p className="notice">C'est envoyé. Ouvre l'e-mail reçu à {email} et clique sur le lien pour te connecter.</p>;
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="email">Ton adresse e-mail</label>
      <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.com" />
      <p className="small muted">Tu recevras un lien de connexion. Pas de mot de passe à retenir.</p>
      <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Envoi…" : "Recevoir mon lien"}</button>
      {state === "error" && <p className="error">{error}</p>}
    </form>
  );
}

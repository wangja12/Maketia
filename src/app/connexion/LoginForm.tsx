"use client";
import { useEffect, useRef, useState } from "react";
import { requestLinkAction } from "./actions.ts";
import { Honeypot } from "@/components/Honeypot.tsx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function LoginForm({ next, initialEmail = "" }: { next: string; initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL_RE.test(clean)) {
      setError("Vérifie ton adresse e-mail : elle doit ressembler à nom@exemple.com.");
      setState("error");
      return;
    }
    setState("sending");
    const res = await requestLinkAction(clean, next, { honeypot: hp, elapsedMs: Date.now() - shownAt.current });
    if (!res.ok) {
      setError(res.message);
      setState("error");
    } else {
      setState("sent");
    }
  }

  if (state === "sent") {
    return <p className="notice" role="status">C'est envoyé. Ouvre l'e-mail reçu à {email} et clique sur le lien pour te connecter. Il est valable 15 minutes.</p>;
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="email">Adresse e-mail</label>
      <input
        id="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={state === "error"}
        aria-describedby={state === "error" ? "email-err" : undefined}
      />
      <Honeypot value={hp} onChange={setHp} />
      <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Envoi…" : "Continuer"}</button>
      {state === "error" && <p id="email-err" className="error" role="alert">{error}</p>}
    </form>
  );
}

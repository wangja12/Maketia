"use client";
// Connexion et inscription : e-mail et mot de passe, ou lien reçu par e-mail (aussi pour le mot de passe oublié).
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FaEye, FaEyeSlash } from "react-icons/fa6";
import { passwordLoginAction, requestLinkAction, signUpAction } from "./actions.ts";
import { Honeypot } from "@/components/Honeypot.tsx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Mode = "password" | "signup" | "link";

export function LoginForm({ next, initialEmail = "", signup = false }: { next: string; initialEmail?: string; signup?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(signup ? "signup" : "password");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [hp, setHp] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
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
    if (mode !== "link" && password.length < (mode === "signup" ? 8 : 1)) {
      setError(mode === "signup" ? "Choisis un mot de passe d'au moins 8 caractères." : "Écris ton mot de passe.");
      setState("error");
      return;
    }
    setState("busy");
    const signals = { honeypot: hp, elapsedMs: Date.now() - shownAt.current };
    const res =
      mode === "link" ? await requestLinkAction(clean, next, signals)
      : mode === "signup" ? await signUpAction(clean, password, next, signals)
      : await passwordLoginAction(clean, password, next, signals);
    if (!res.ok) {
      setError(res.message);
      setState("error");
    } else if (mode === "link") {
      setState("sent");
    } else {
      router.push(res.next ?? "/tableau-de-bord");
      router.refresh();
    }
  }

  if (state === "sent") {
    return <p className="notice" role="status">C'est envoyé. Ouvre l'e-mail reçu à {email} et appuie sur le lien pour te connecter. Il est valable 15 minutes.</p>;
  }
  const busy = state === "busy";
  return (
    <form onSubmit={submit} noValidate className="auth-form">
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
        aria-describedby={state === "error" ? "auth-err" : undefined}
      />
      {mode !== "link" && (
        <>
          <div className="auth-pass-head">
            <label htmlFor="password">{mode === "signup" ? "Choisis un mot de passe" : "Mot de passe"}</label>
            {mode === "password" && (
              <button type="button" className="link-plain small" onClick={() => { setMode("link"); setState("idle"); }}>
                Mot de passe oublié ?
              </button>
            )}
          </div>
          <div className="auth-pass">
            <input
              id="password"
              type={show ? "text" : "password"}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={mode === "signup" ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" className="auth-eye" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShow((v) => !v)}>
              {show ? <FaEyeSlash aria-hidden /> : <FaEye aria-hidden />}
            </button>
          </div>
          {mode === "signup" && <p className="small muted auth-hint">8 caractères au moins.</p>}
        </>
      )}
      <Honeypot value={hp} onChange={setHp} />
      <button type="submit" disabled={busy}>
        {busy ? "Un instant…" : mode === "signup" ? "Créer mon compte" : mode === "link" ? "Recevoir un lien de connexion" : "Se connecter"}
      </button>
      {state === "error" && <p id="auth-err" className="error" role="alert">{error}</p>}
      {mode === "link" ? (
        <button type="button" className="link-plain small auth-alt" onClick={() => { setMode(signup ? "signup" : "password"); setState("idle"); }}>
          Revenir au mot de passe
        </button>
      ) : !signup ? (
        <button type="button" className="link-plain small auth-alt" onClick={() => { setMode("link"); setState("idle"); }}>
          Recevoir plutôt un lien par e-mail
        </button>
      ) : null}
    </form>
  );
}

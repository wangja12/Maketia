import { LoginForm } from "./LoginForm.tsx";
import Link from "next/link";
import { googleEnabled } from "@/lib/auth/google.ts";
import { LogoMark } from "@/components/landing/Art.tsx";

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string; email?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/tableau-de-bord";
  return (
    <main className="auth-wrap">
      <div className="auth-card">
      <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 10, fontWeight: 800, color: "var(--text)" }}><LogoMark /> Maketia</Link>
      <h1 style={{ fontSize: "1.6rem", margin: "20px 0 6px" }}>Bienvenue</h1>
      <p className="muted" style={{ marginTop: 0 }}>Connecte-toi ou crée ton espace, c'est le même chemin.</p>
      {sp.erreur === "lien" && <p className="error">Ce lien de connexion n'est plus valable. Demandes-en un nouveau.</p>}
      {sp.erreur === "google" && <p className="error">La connexion avec Google n'a pas abouti. Réessaie, ou reçois un lien par e-mail.</p>}
      <div>
        {googleEnabled() && (
          <>
            <a className="button google" href={`/auth/google?next=${encodeURIComponent(next)}`}>Continuer avec Google</a>
            <p className="small muted" style={{ textAlign: "center" }}>ou</p>
          </>
        )}
        <LoginForm next={next} initialEmail={typeof sp.email === "string" ? sp.email.slice(0, 200) : ""} />
      </div>
      </div>
    </main>
  );
}

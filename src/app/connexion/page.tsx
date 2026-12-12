import { LoginForm } from "./LoginForm.tsx";
import { googleEnabled } from "@/lib/auth/google.ts";

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/tableau-de-bord";
  return (
    <main className="container narrow">
      <h1>Connexion</h1>
      {sp.erreur === "lien" && <p className="error">Ce lien de connexion n'est plus valable. Demandes-en un nouveau.</p>}
      {sp.erreur === "google" && <p className="error">La connexion avec Google n'a pas abouti. Réessaie, ou reçois un lien par e-mail.</p>}
      <div className="card">
        {googleEnabled() && (
          <>
            <a className="button google" href={`/auth/google?next=${encodeURIComponent(next)}`}>Continuer avec Google</a>
            <p className="small muted" style={{ textAlign: "center" }}>ou</p>
          </>
        )}
        <LoginForm next={next} />
      </div>
    </main>
  );
}

import { LoginForm } from "./LoginForm.tsx";

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/tableau-de-bord";
  return (
    <main className="container narrow">
      <h1>Connexion</h1>
      {sp.erreur && <p className="error">Ce lien de connexion n'est plus valable. Demandes-en un nouveau.</p>}
      <div className="card">
        <LoginForm next={next} />
      </div>
    </main>
  );
}

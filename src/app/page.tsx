import Link from "next/link";

export default function Home() {
  return (
    <main className="container narrow">
      <h1>Vends tes formations et produits digitaux, payés en Mobile Money.</h1>
      <p className="muted">
        Dépose ton fichier ou tes vidéos. L'IA écrit ta page de vente. Tes clients paient en Wave, Orange Money, MTN ou carte,
        et reçoivent leur accès tout seuls. Maketia teste tes pages et te propose des améliorations.
      </p>
      <div className="row">
        <Link className="button" href="/connexion">Créer mon espace</Link>
        <Link className="button secondary" href="/mes-achats">Retrouver mes achats</Link>
      </div>
      <div className="card">
        <h3>Comment ça marche</h3>
        <ol>
          <li>Tu crées un produit et réponds à cinq questions.</li>
          <li>L'IA écrit une à trois pages de vente, que tu relis et corriges.</li>
          <li>Tu partages le lien dans tes pubs, ta bio et tes statuts WhatsApp.</li>
          <li>Chaque vente livre l'accès à l'acheteur et te prévient par e-mail ou Telegram.</li>
        </ol>
      </div>
    </main>
  );
}

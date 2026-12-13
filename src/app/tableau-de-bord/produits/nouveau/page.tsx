import { createProduct } from "../../actions.ts";

export default function NewProduct() {
  return (
    <div className="narrow">
      <h1>Nouveau produit</h1>
      <form action={createProduct} className="card">
        <label htmlFor="type">Type de produit</label>
        <select id="type" name="type" defaultValue="file">
          <option value="file">Fichier à télécharger (PDF, ZIP, modèles…)</option>
          <option value="course">Formation vidéo avec espace membre</option>
        </select>
        <label htmlFor="title">Titre</label>
        <input id="title" name="title" required maxLength={120} placeholder="Bouclier Anti-Arnaque 2027" />
        <label htmlFor="price">Prix en FCFA</label>
        <input id="price" name="price" required inputMode="numeric" placeholder="5000" />
        <h3>Les cinq questions</h3>
        <p className="small muted">L'IA s'en sert pour écrire ta page de vente. Sois précis : elle n'invente rien.</p>
        <label htmlFor="audience">1. Pour qui est ce produit ?</label>
        <textarea id="audience" name="audience" required />
        <label htmlFor="problem">2. Quel problème règle-t-il ?</label>
        <textarea id="problem" name="problem" required />
        <label htmlFor="result">3. Quel résultat concret obtient l'acheteur ?</label>
        <textarea id="result" name="result" required />
        <label htmlFor="bonus">4. Y a-t-il un bonus ? (facultatif)</label>
        <textarea id="bonus" name="bonus" />
        <p className="small muted">5. Le prix : c'est celui indiqué plus haut.</p>
        <p className="small muted">En créant le produit, l'IA écrit tout de suite 3 pages de vente (problème, transformation, démonstration), mises en test à parts égales. Ça prend quelques secondes.</p>
        <button type="submit">Créer le produit et écrire mes pages</button>
      </form>
    </div>
  );
}

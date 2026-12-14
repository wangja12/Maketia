// Les pages d'aperçu avec des exemples (/apercu/...) ne s'affichent nulle part, sauf si SHOW_DEMO_PAGES=1 est
// réglé exprès. Personne ne doit tomber sur un faux produit ou de faux chiffres.
export function demoPagesAllowed(): boolean {
  return process.env.SHOW_DEMO_PAGES === "1";
}

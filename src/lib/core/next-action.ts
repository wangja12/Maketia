// Conseiller « prochaine action » (tests/next-action.test.ts) : lit les vrais chiffres du créateur et propose
// une à trois actions. Il ne fait rien tout seul et n'invente aucun chiffre : sans données, il ne dit rien de chiffré.

export interface CreatorSignals {
  products: number;
  published: number;
  productsWithoutLivePage: number;
  visitors30: number;
  checkoutStarts30: number;
  paid30: number;
  paidTotal: number;
  payoutReady: boolean;
  kycStatus: string;
  abandoned7: number;
  activeDiscounts: number;
  hasShop: boolean;
}

export interface NextAction { key: string; title: string; why: string; href: string }

export function nextActions(s: CreatorSignals): NextAction[] {
  const out: NextAction[] = [];
  const add = (a: NextAction) => out.length < 3 && out.push(a);
  if (s.products === 0) {
    add({ key: "first", title: "Ajoute ton premier produit", why: "Rien n'est en vente pour l'instant.", href: "/tableau-de-bord/produits/nouveau" });
    return out;
  }
  if (s.published === 0) add({ key: "publish", title: "Mets un produit en vente", why: "Tes produits sont encore en brouillon : personne ne peut les acheter.", href: "/tableau-de-bord/produits?statut=brouillon" });
  if (s.productsWithoutLivePage > 0) add({ key: "pages", title: "Mets une page en ligne", why: `${s.productsWithoutLivePage} produit${s.productsWithoutLivePage > 1 ? "s n'ont" : " n'a"} aucune page de vente visible.`, href: "/tableau-de-bord/produits" });
  if (!s.payoutReady) add({ key: "payout", title: "Ajoute ton numéro Mobile Money", why: "Il faut un numéro pour recevoir tes gains.", href: "/tableau-de-bord/reglages" });
  if (s.paidTotal > 0 && s.kycStatus !== "approved" && s.kycStatus !== "pending") add({ key: "kyc", title: "Vérifie ton identité", why: "Elle est demandée une fois, avant ton premier versement.", href: "/tableau-de-bord/reglages#identite" });
  if (s.published > 0 && s.visitors30 < 30) add({ key: "traffic", title: "Partage ton lien sur WhatsApp", why: s.visitors30 === 0 ? "Personne n'a encore vu ta page ce mois-ci." : `Seulement ${s.visitors30} visiteur${s.visitors30 > 1 ? "s" : ""} en 30 jours : la page a besoin d'être vue.`, href: "/tableau-de-bord/produits" });
  else if (s.visitors30 >= 100 && s.checkoutStarts30 === 0) add({ key: "hook", title: "Change l'accroche de ta page", why: `${s.visitors30} visiteurs en 30 jours, mais personne n'a cliqué pour payer.`, href: "/tableau-de-bord/produits" });
  else if (s.checkoutStarts30 >= 5 && s.paid30 / s.checkoutStarts30 < 0.3) add({ key: "checkout", title: "Rassure au moment du paiement", why: `${s.checkoutStarts30} paiements commencés, ${s.paid30} terminés en 30 jours.`, href: "/tableau-de-bord/marketing?outil=messages" });
  if (s.abandoned7 >= 3) add({ key: "recover", title: "Relance les paiements non terminés", why: `${s.abandoned7} paiements commencés cette semaine n'ont pas abouti.`, href: "/tableau-de-bord/marketing?outil=messages" });
  if (s.paid30 >= 3 && s.activeDiscounts === 0) add({ key: "promo", title: "Lance un code promo pour tes acheteurs", why: `${s.paid30} ventes ce mois-ci : un code envoyé à tes clients peut en amener d'autres.`, href: "/tableau-de-bord/marketing?outil=codes" });
  if (s.published >= 2 && !s.hasShop) add({ key: "shop", title: "Crée ta boutique", why: "Une seule page pour montrer tous tes produits.", href: "/tableau-de-bord/reglages" });
  return out;
}

// Informations de l'éditeur du site, reprises dans les mentions légales, les CGU et la politique de confidentialité.
//
// Lancement en nom propre (personne physique, sans société pour l'instant) : seuls trois champs sont à remplir.
// Tant qu'ils valent null, ils s'affichent « À compléter » en surligné.
// Les champs facultatifs (société, RCCM, NCC, etc.) restent masqués tant qu'ils valent null.

export const EDITEUR = {
  // ── À remplir avant l'ouverture publique ──
  nom: "GUELI Wang-Ja" as string | null, // Nom et prénoms de l'éditeur, aussi directeur de la publication (donné le 14 déc. 2026)
  email: "maketia.africa@gmail.com" as string | null, // Adresse e-mail de contact publique (donnée par Wang-Ja le 14 déc. 2026)
  ville: "Abidjan" as string | null, // Ville de résidence

  // ── Facultatif : affiché seulement une fois renseigné ──
  forme: null as string | null, // Ex. : entreprenant, entreprise individuelle, SARL, SASU
  capital: null as string | null, // Ex. : 1 000 000 FCFA (si société)
  rccm: null as string | null, // Numéro au registre du commerce (RCCM)
  ncc: null as string | null, // Numéro de compte contribuable (NCC)
  adresse: null as string | null, // Adresse complète du siège (si société)
  telephone: null as string | null,
  directeurPublication: null as string | null, // Si différent de l'éditeur
  declarationArtci: null as string | null, // Numéro de l'autorisation ou du récépissé ARTCI
};

/** Vrai tant que l'éditeur n'a pas déclaré de société. */
export const enNomPropre = () => !EDITEUR.forme && !EDITEUR.rccm;

export const HEBERGEUR = {
  nom: "Vercel Inc.",
  adresse: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
  site: "https://vercel.com",
};

export const MISE_A_JOUR = "14 décembre 2026";

// Informations de l'éditeur du site, reprises dans les mentions légales, les CGU et la politique de confidentialité.
// Chaque valeur à null s'affiche « À compléter » en surligné jusqu'à ce qu'elle soit remplie.

export const EDITEUR = {
  nom: null as string | null, // Nom de la société, ou ton nom si tu exerces en nom propre
  forme: null as string | null, // Ex. : SARL, SAS, entreprise individuelle
  capital: null as string | null, // Ex. : 1 000 000 FCFA (si société)
  rccm: null as string | null, // Numéro au registre du commerce (RCCM)
  ncc: null as string | null, // Numéro de compte contribuable (NCC)
  adresse: null as string | null, // Adresse complète du siège
  email: null as string | null, // Adresse de contact
  telephone: null as string | null,
  directeurPublication: null as string | null, // Personne responsable du contenu du site
  declarationArtci: null as string | null, // Numéro du récépissé de déclaration à l'ARTCI
};

export const HEBERGEUR = {
  nom: "Vercel Inc.",
  adresse: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
  site: "https://vercel.com",
};

export const MISE_A_JOUR = "13 décembre 2026";

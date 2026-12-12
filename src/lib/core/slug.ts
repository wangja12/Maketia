export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Ajoute un suffixe court pour rendre le slug unique. */
export function uniqueSlug(input: string, suffix: string): string {
  const base = slugify(input) || "produit";
  const clean = slugify(suffix).slice(0, 6);
  return clean ? `${base}-${clean}` : base;
}

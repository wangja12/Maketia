// Photo de profil affichée : celle que la personne a envoyée, sinon celle de son compte Google, sinon aucune
// (on montre alors l'initiale du nom).
export interface AvatarFields {
  id: string;
  avatar_path?: string | null;
  avatar_updated_at?: Date | string | null;
  google_picture_url?: string | null;
}

export function avatarSrc(p: AvatarFields | null | undefined): string | null {
  if (!p) return null;
  if (p.avatar_path) {
    const v = p.avatar_updated_at ? new Date(p.avatar_updated_at).getTime() : 0;
    return `/api/avatar/${p.id}?v=${v}`;
  }
  if (p.google_picture_url && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(p.google_picture_url)) return p.google_picture_url;
  return null;
}

export function initialOf(name: string): string {
  return (name.trim()[0] ?? "M").toUpperCase();
}

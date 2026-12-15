// Zones du franc CFA (tests/currency-zone.test.ts). XOF (UEMOA) et XAF (CEMAC) valent la même chose, mais un
// paiement en XAF passe par d'autres opérateurs : il n'est ouvert que si le partenaire de paiement le prend en charge.

const UEMOA: Record<string, string> = { "225": "CI", "221": "SN", "229": "BJ", "226": "BF", "223": "ML", "227": "NE", "228": "TG", "245": "GW" };
const CEMAC: Record<string, string> = { "237": "CM", "241": "GA", "242": "CG", "235": "TD", "236": "CF", "240": "GQ" };

export type Zone = { currency: "XOF" | "XAF"; country: string };

/** Zone d'après le numéro de téléphone au format +XXX... ; null si le pays n'est dans aucune des deux zones. */
export function zoneForPhone(phone: string | null | undefined): Zone | null {
  if (!phone?.startsWith("+")) return null;
  const code = phone.slice(1, 4);
  if (UEMOA[code]) return { currency: "XOF", country: UEMOA[code] };
  if (CEMAC[code]) return { currency: "XAF", country: CEMAC[code] };
  return null;
}

export function zoneOpen(zone: Zone | null, xafEnabled: boolean): boolean {
  return !zone || zone.currency === "XOF" || xafEnabled;
}

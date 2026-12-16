import "server-only";
// Journal de sécurité (table security_events) : on note ce qui sert à repérer un abus, jamais un mot de passe, un
// jeton, ni une adresse ou un numéro en clair.
import { q } from "../db/index.ts";

export function maskEmailForLog(email: string): string {
  const [user, domain] = email.toLowerCase().split("@");
  if (!user || !domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}

export async function logSecurity(kind: string, detail: Record<string, unknown> = {}, actorId: string | null = null): Promise<void> {
  await q`insert into security_events (kind, actor_id, detail) values (${kind.slice(0, 40)}, ${actorId}, ${JSON.stringify(detail).slice(0, 2000)}::jsonb)`;
  if (Math.random() < 0.01) await q`delete from security_events where created_at < now() - interval '180 days'`;
}

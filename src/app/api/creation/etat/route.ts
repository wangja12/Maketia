import { after } from "next/server";
import { one } from "@/lib/db/index.ts";
import { fail, json } from "@/lib/http.ts";
import { advanceJob } from "@/lib/services/creation.ts";

export const maxDuration = 60;

/**
 * État d'une création, demandé toutes les quelques secondes par la page d'attente de l'acheteur.
 * Chaque demande fait aussi avancer la création d'une étape, en arrière-plan, si personne d'autre n'y travaille.
 */
export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get("ref") ?? "";
  if (!/^MK-[A-Z0-9]{20}$/.test(reference)) return fail("Référence invalide.");
  const job = await one<{ id: string; status: string; step: string; locked_until: Date | null }>`
    select j.id, j.status, j.step, j.locked_until from creation_jobs j join orders o on o.id = j.order_id
    where o.reference = ${reference} and o.status = 'paid'`;
  if (!job) return json({ status: "none" });
  const busy = job.locked_until && new Date(job.locked_until).getTime() > Date.now();
  if ((job.status === "queued" || job.status === "running") && !busy) after(() => advanceJob(job.id, 50_000));
  return json({ status: job.status, step: job.step });
}

// Sécurité des fichiers vendus (propriétaire de la plateforme seulement) : signalements d'acheteurs et quarantaines.
import type { Metadata } from "next";
import { q } from "@/lib/db/index.ts";
import { SCAN_LABEL, type ScanStatus } from "@/lib/core/file-kinds.ts";
import { antivirusConfigured } from "@/lib/services/file-scan.ts";
import { blockFile, releaseFile } from "./actions.ts";
import { requirePlatformOwner } from "./owner.ts";

export const metadata: Metadata = { title: "Sécurité des fichiers", robots: { index: false, follow: false } };

const REASON: Record<string, string> = { virus: "Virus ou appareil bizarre", faux: "Pas ce qui était annoncé", installation: "Ne s'installe pas", autre: "Autre" };

export default async function Securite() {
  await requirePlatformOwner();
  const [reports, held] = await Promise.all([
    q<{ id: string; file_id: string; reason: string; message: string | null; created_at: string; filename: string; title: string; email: string; scan_status: string | null }>`
      select r.id, r.file_id, r.reason, r.message, r.created_at, f.filename, p.title, u.email, f.scan_status
      from file_reports r join product_files f on f.id = r.file_id join products p on p.id = f.product_id join profiles u on u.id = p.creator_id
      order by r.created_at desc limit 50`,
    q<{ id: string; filename: string; title: string; email: string; scan_status: string; scan_detail: string | null }>`
      select f.id, f.filename, p.title, u.email, f.scan_status, f.scan_detail
      from product_files f join products p on p.id = f.product_id join profiles u on u.id = p.creator_id
      where f.scan_status in ('blocked', 'pending') order by f.created_at desc limit 100`,
  ]);
  return (
    <main className="container narrow">
      <h1>Sécurité des fichiers</h1>
      <p className="muted">
        {antivirusConfigured() ? "L'antivirus est branché : chaque fichier est analysé à l'envoi, puis de nouveau chaque semaine." : "L'antivirus n'est pas branché ici : les logiciels restent en attente jusqu'à la mise en ligne sur notre serveur."}
      </p>
      <h2>Signalements des acheteurs</h2>
      {reports.length === 0 ? <p className="muted">Aucun signalement.</p> : (
        <ul className="secu-list">
          {reports.map((r) => (
            <li key={r.id}>
              <b>{r.filename}</b> · {r.title} · {r.email}
              <br /><span className="small">{REASON[r.reason] ?? r.reason}{r.message ? ` : « ${r.message} »` : ""}</span>
              {r.scan_status !== "blocked" && (
                <form action={blockFile}><input type="hidden" name="id" value={r.file_id} /><button className="button secondary small">Mettre en quarantaine</button></form>
              )}
            </li>
          ))}
        </ul>
      )}
      <h2>Fichiers retenus</h2>
      {held.length === 0 ? <p className="muted">Aucun fichier retenu.</p> : (
        <ul className="secu-list">
          {held.map((f) => (
            <li key={f.id}>
              <b>{f.filename}</b> · {f.title} · {f.email}
              <br /><span className="small">{SCAN_LABEL[f.scan_status as ScanStatus] ?? f.scan_status}{f.scan_detail ? ` (${f.scan_detail})` : ""}</span>
              {f.scan_status === "blocked" && (
                <form action={releaseFile}><input type="hidden" name="id" value={f.id} /><button className="button secondary small">Lever et réanalyser</button></form>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

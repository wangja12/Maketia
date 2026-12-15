// Réglages : relier son numéro WhatsApp pour relancer les acheteurs qui l'ont accepté au paiement.
import { one, q } from "@/lib/db/index.ts";
import { getSession, openWaConfigured } from "@/lib/services/openwa.ts";
import { connectWhatsApp, disconnectWhatsApp, setFollowUps } from "../whatsapp-actions.ts";

const NOTES: Record<string, { ok: boolean; text: string }> = {
  qr: { ok: true, text: "Scanne le code avec WhatsApp sur ton téléphone : Appareils connectés, puis Connecter un appareil." },
  on: { ok: true, text: "Relances WhatsApp activées." },
  off: { ok: true, text: "Relances WhatsApp coupées. Les e-mails continuent." },
  delie: { ok: true, text: "Ton numéro est délié de Maketia." },
  accord: { ok: false, text: "Coche la case pour confirmer que tu as compris le risque." },
  erreur: { ok: false, text: "La passerelle WhatsApp ne répond pas. Réessaie dans quelques minutes." },
  indisponible: { ok: false, text: "Les relances WhatsApp ne sont pas encore ouvertes sur Maketia." },
};

export async function WhatsAppFollowUps({ userId, note }: { userId: string; note?: string }) {
  if (!openWaConfigured()) return null;
  const p = await one<{ wa_session_id: string | null; wa_status: string | null; wa_followups: boolean }>`
    select wa_session_id, wa_status, wa_followups from profiles where id = ${userId}`;
  const live = p?.wa_session_id ? await getSession(p.wa_session_id) : null;
  const status = live?.status ?? p?.wa_status ?? null;
  if (live && p && live.status !== p.wa_status) {
    await q`update profiles set wa_status = ${live.status}, wa_phone = ${live.phone},
              wa_connected_at = case when ${live.status} = 'ready' and wa_connected_at is null then now() else wa_connected_at end
            where id = ${userId}`;
  }
  const stats = await one<{ sent: number; stops: number }>`
    select (select count(*)::int from wa_queue where creator_id = ${userId} and status = 'sent' and sent_at > now() - interval '30 days') as sent,
           (select count(*)::int from wa_optouts where creator_id = ${userId}) as stops`;
  const n = note ? NOTES[note] : null;
  return (
    <div className="card" id="whatsapp">
      <h2>Relancer tes clients sur WhatsApp</h2>
      <p className="muted">
        Relie ton numéro WhatsApp : tes acheteurs qui l'acceptent au paiement reçoivent de ta part un message si leur paiement
        ne va pas au bout, et un merci après l'achat. 2 messages au plus par client, et ils peuvent répondre STOP. L'e-mail part toujours.
      </p>
      {n && <p className={n.ok ? "notice" : "error"}>{n.text}</p>}

      {!p?.wa_session_id ? (
        <form action={connectWhatsApp}>
          <p className="ds-warn small">
            Ce n'est pas l'application officielle de Meta : WhatsApp peut restreindre ou bloquer un numéro relié ainsi.
            Utilise de préférence un numéro réservé à tes ventes, pas ton numéro personnel.
          </p>
          <label className="check"><input type="checkbox" name="accept" /> J'ai compris le risque et je relie mon numéro.</label>
          <button type="submit" style={{ marginTop: 12 }}>Relier mon numéro WhatsApp</button>
        </form>
      ) : status === "ready" ? (
        <>
          <p><span className="badge ok">relié</span> {live?.phone ? `+${live.phone}` : "Ton numéro"} est relié.</p>
          <p className="small muted">30 derniers jours : {stats?.sent ?? 0} message{(stats?.sent ?? 0) > 1 ? "s" : ""} envoyé{(stats?.sent ?? 0) > 1 ? "s" : ""}, {stats?.stops ?? 0} client{(stats?.stops ?? 0) > 1 ? "s ont" : " a"} répondu STOP.</p>
          <form action={setFollowUps}>
            <label className="check"><input type="checkbox" name="on" defaultChecked={p.wa_followups} /> Relancer mes acheteurs qui l'ont accepté</label>
            <button type="submit" className="secondary" style={{ marginTop: 8 }}>Enregistrer</button>
          </form>
          <form action={disconnectWhatsApp} style={{ marginTop: 12 }}>
            <button type="submit" className="linklike small">Délier mon numéro</button>
          </form>
        </>
      ) : (
        <>
          <p className="small muted">Sur ton téléphone : WhatsApp, puis Appareils connectés, puis Connecter un appareil, et scanne ce code. Il change toutes les minutes.</p>
          <img src={`/api/openwa/qr?t=${Date.now()}`} alt="Code QR pour relier ton numéro WhatsApp" width={240} height={240} style={{ background: "#fff", borderRadius: 8 }} />
          <p className="small"><a href="/tableau-de-bord/reglages#whatsapp">J'ai scanné, actualiser</a></p>
          <form action={connectWhatsApp}>
            <input type="hidden" name="accept" value="on" />
            <button type="submit" className="secondary ds-small-btn">Nouveau code</button>
          </form>
          <form action={disconnectWhatsApp} style={{ marginTop: 10 }}>
            <button type="submit" className="linklike small">Annuler</button>
          </form>
        </>
      )}
    </div>
  );
}

// Réglages : relier son numéro WhatsApp pour relancer les acheteurs qui l'ont accepté au paiement.
import { one } from "@/lib/db/index.ts";
import { syncCreatorSession } from "@/lib/services/wa-session.ts";
import { getSession, openWaConfigured } from "@/lib/services/openwa.ts";
import { connectWhatsApp, disconnectWhatsApp, setFollowUps } from "../whatsapp-actions.ts";

const NOTES: Record<string, { ok: boolean; text: string }> = {
  duplicate: { ok: false, text: "Ce numéro est déjà relié à un autre compte Maketia. Utilise un autre numéro, ou délie-le d'abord de l'autre compte." },
  trop: { ok: false, text: "Trop d'essais. Réessaie dans une heure." },
  qr: { ok: true, text: "Scanne le code avec WhatsApp sur ton téléphone : Appareils connectés, puis Connecter un appareil." },
  on: { ok: true, text: "Relances WhatsApp activées." },
  off: { ok: true, text: "Relances WhatsApp coupées. Les e-mails continuent." },
  delie: { ok: true, text: "Ton numéro est délié de Maketia." },
  accord: { ok: false, text: "Coche la case pour confirmer que tu as compris le risque." },
  erreur: { ok: false, text: "La passerelle WhatsApp ne répond pas. Réessaie dans quelques minutes." },
  indisponible: { ok: false, text: "Les relances WhatsApp ne sont pas encore ouvertes sur Maketia." },
};

export async function WhatsAppFollowUps({ userId, note }: { userId: string; note?: string }) {
  if (!(await openWaConfigured())) return null;
  const p = await one<{ wa_session_id: string | null; wa_status: string | null; wa_followups: boolean }>`
    select wa_session_id, wa_status, wa_followups from profiles where id = ${userId}`;
  const live = p?.wa_session_id ? await getSession(p.wa_session_id) : null;
  const status = p?.wa_session_id ? (await syncCreatorSession(userId, live)) ?? p.wa_status : null;
  const stats = await one<{ sent: number; stops: number }>`
    select (select count(*)::int from wa_queue where creator_id = ${userId} and status = 'sent' and sent_at > now() - interval '30 days') as sent,
           (select count(*)::int from wa_optouts where creator_id = ${userId}) as stops`;
  const n = note ? NOTES[note] : null;
  return (
    <div className="card" id="whatsapp">
      <h2>Relancer tes clients sur WhatsApp</h2>
      <p className="muted">
        Relie ton numéro WhatsApp : les acheteurs qui donnent leur numéro au paiement reçoivent de ta part un message si leur
        paiement ne va pas au bout, et un merci après l'achat. 2 messages au plus par client, et ils peuvent répondre STOP. L'e-mail part toujours.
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
      ) : status === "duplicate" ? (
        <>
          <p className="error">Ce numéro est déjà relié à un autre compte Maketia : il n'a pas été relié au tien.</p>
          <form action={connectWhatsApp}>
            <input type="hidden" name="accept" value="on" />
            <button type="submit" className="secondary ds-small-btn">Scanner avec un autre numéro</button>
          </form>
          <form action={disconnectWhatsApp} style={{ marginTop: 10 }}>
            <button type="submit" className="linklike small">Annuler</button>
          </form>
        </>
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

// État du lancement, pour le propriétaire de Maketia seulement : ce qui manque pour que le circuit
// « payer → recevoir → être payé » tourne pour de vrai, et les preuves qu'il a tourné (vraies ventes, vrais versements).
// Aucune valeur secrète n'est affichée : seulement « réglé » ou « manquant ».
import { notFound } from "next/navigation";
import { FaCircleCheck, FaCircleExclamation } from "react-icons/fa6";
import { currentUser } from "@/lib/auth/index.ts";
import { one } from "@/lib/db/index.ts";
import { envFlag, envOptional, siteUrl } from "@/lib/env.ts";
import { estimateCostUsd } from "@/lib/core/ai-budget.ts";
import { formatXof } from "@/lib/core/money.ts";
import { q } from "@/lib/db/index.ts";
import { reviewKyc } from "../kyc-actions.ts";
import { markPayoutSent } from "../payout-actions.ts";
import { logSecurity } from "@/lib/services/security-log.ts";
import { createOpenWaPairing } from "../openwa-actions.ts";
import { openWaConfigured, publicEndpoint } from "@/lib/services/openwa.ts";
import { validPairingCode } from "@/lib/core/openwa.ts";

export const metadata = { title: "État du lancement" };
export const dynamic = "force-dynamic";

const has = (...names: string[]) => names.every((n) => !!envOptional(n));

function Item({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <li className="ds-row ds-row-static">
      {ok ? <FaCircleCheck aria-hidden className="launch-ok" /> : <FaCircleExclamation aria-hidden className="launch-ko" />}
      <span className="ds-row-main"><b>{title}</b><span className="small muted">{text}</span></span>
    </li>
  );
}

export default async function Launch({ searchParams }: { searchParams: Promise<{ appairage?: string }> }) {
  const sp = await searchParams;
  const user = (await currentUser())!;
  const me = await one<{ is_platform_owner: boolean }>`select is_platform_owner from profiles where id = ${user.id}`;
  if (!me?.is_platform_owner) {
    await logSecurity("acces_refuse", { page: "lancement" }, user.id).catch(() => {});
    return notFound();
  }

  const waReady = await openWaConfigured();
  const pairCode = sp.appairage && validPairingCode(sp.appairage) ? sp.appairage : null;
  const [sales, payouts, ai] = await Promise.all([
    one<{ n: number; total: number; last: Date | string | null }>`
      select count(*)::int as n, coalesce(sum(amount_xof), 0)::int as total, max(paid_at) as last from orders where status = 'paid'`,
    one<{ n: number; total: number; failed: number }>`
      select count(*) filter (where status = 'succeeded')::int as n, coalesce(sum(amount_xof) filter (where status = 'succeeded'), 0)::int as total,
             count(*) filter (where status = 'failed')::int as failed from payouts`,
    one<{ actions: number; input: number; output: number; creators: number }>`
      select count(*)::int as actions, coalesce(sum(input_tokens), 0)::int as input, coalesce(sum(output_tokens), 0)::int as output,
             count(distinct creator_id)::int as creators from ai_usage where created_at >= date_trunc('month', now())`,
  ]);
  const withdrawals = await q<{ id: string; amount_xof: number; mobile: string; operator: string; created_at: Date | string; email: string; payout_name: string | null }>`
    select w.id, w.amount_xof, w.mobile, w.operator, w.created_at, p.email, p.payout_name
    from payouts w join profiles p on p.id = w.creator_id
    where w.status in ('queued','manual') order by w.created_at limit 30`;
  const kyc = await q<{ id: string; email: string; payout_name: string | null; payout_phone: string | null; kyc_submitted_at: Date | string }>`
    select id, email, payout_name, payout_phone, kyc_submitted_at from profiles where kyc_status = 'pending' order by kyc_submitted_at limit 30`;
  // Droits du rôle avec lequel l'app se connecte à la base (lecture seule).
  const dbRole = await one<{ role: string; superuser: boolean; createrole: boolean; createdb: boolean; bypassrls: boolean; neon_admin: boolean; owns_db: boolean }>`
    select current_user as role, r.rolsuper as superuser, r.rolcreaterole as createrole, r.rolcreatedb as createdb, r.rolbypassrls as bypassrls,
           exists (select 1 from pg_auth_members m join pg_roles g on g.oid = m.roleid where m.member = r.oid and g.rolname = 'neon_superuser') as neon_admin,
           (select pg_get_userbyid(datdba) = current_user from pg_database where datname = current_database()) as owns_db
    from pg_roles r where r.rolname = current_user`.catch(() => null);
  const site = siteUrl();
  const ownDomain = !/vercel\.app|localhost/.test(site);
  const priceIn = Number(envOptional("GEMINI_PRICE_INPUT_PER_M") ?? NaN);
  const priceOut = Number(envOptional("GEMINI_PRICE_OUTPUT_PER_M") ?? NaN);
  const cost = estimateCostUsd(ai?.input ?? 0, ai?.output ?? 0, Number.isFinite(priceIn) ? priceIn : null, Number.isFinite(priceOut) ? priceOut : null);

  return (
    <>
      <h1 className="ds-h1">État du lancement</h1>
      <p className="muted ds-lead">Ce qui doit être vrai avant d'ouvrir Maketia aux créateurs. Visible par toi seul.</p>

      <section className="ds-block">
        <h2>1. L'acheteur paie</h2>
        <ul className="ds-list">
          <Item ok={has("GENIUSPAY_API_KEY", "GENIUSPAY_SECRET_KEY")} title="Clés GeniusPay" text="GENIUSPAY_API_KEY et GENIUSPAY_SECRET_KEY dans Vercel ou sur le serveur." />
          <Item ok={has("GENIUSPAY_WEBHOOK_SECRET")} title="Confirmation signée des paiements" text="GENIUSPAY_WEBHOOK_SECRET : sans lui, aucun paiement n'est confirmé (et c'est voulu)." />
          <Item ok={ownDomain} title="Domaine propre" text={ownDomain ? site : "Le site tourne encore sur une adresse vercel.app. Le domaine est aussi nécessaire pour que Claude ou ChatGPT joignent le MCP."} />
        </ul>
      </section>

      <section className="ds-block">
        <h2>2. L'acheteur reçoit</h2>
        <ul className="ds-list">
          <Item ok={has("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "EMAIL_FROM")} title="Envoi des e-mails" text="SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD et EMAIL_FROM : accès, reçus, lien de connexion, relances." />
          <Item ok={has("BLOB_READ_WRITE_TOKEN") || !process.env.VERCEL} title="Stockage des fichiers" text="Vercel Blob sur Vercel, disque sur ton serveur." />
          <Item ok={has("WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE") || has("OPENWA_URL", "OPENWA_API_KEY", "OPENWA_SESSION")} title="Alertes WhatsApp automatiques (facultatif)" text="Au choix : l'API WhatsApp Business de Meta, payante au message (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_TEMPLATE avec {{1}}), ou une passerelle OpenWA sur ton propre serveur, gratuite mais non officielle, avec un numéro dédié que WhatsApp peut bloquer (OPENWA_URL en https, OPENWA_API_KEY, OPENWA_SESSION). WHATSAPP_PROVIDER = meta ou openwa pour forcer l'un des deux." />
          <Item ok={has("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET")} title="Connexion Google" text="Déclare aussi l'adresse de retour /auth/google/retour de chaque domaine dans Google Cloud." />
        </ul>
      </section>

      <section className="ds-block" id="whatsapp">
        <h2>Relances WhatsApp des clients</h2>
        <ul className="ds-list">
          <Item ok={waReady} title="Serveur WhatsApp (OpenWA)" text={waReady ? "Relié. Les créateurs peuvent relier leur numéro dans Réglages." : "Pas encore relié. Il faut un petit serveur Ubuntu (2 Go de mémoire), puis une seule commande."} />
          <Item ok={!!process.env.VERCEL_AUTOMATION_BYPASS_SECRET || ownDomain} title="Maketia joignable par le serveur WhatsApp" text="Pour recevoir les réponses STOP et l'état des numéros : un domaine propre, ou le contournement de la protection Vercel pour l'automatisation (Vercel, Réglages du projet, Deployment Protection)." />
        </ul>
        <form action={createOpenWaPairing} style={{ marginTop: 12 }}>
          <button type="submit" className="secondary ds-small-btn">{waReady ? "Relier un autre serveur" : "Préparer la commande d'installation"}</button>
        </form>
        {pairCode && (
          <div className="card" style={{ marginTop: 12 }}>
            <p className="small">Sur ton serveur, colle cette commande (valable 2 heures, une seule fois). Elle installe tout et relie le serveur à Maketia :</p>
            <pre className="codeblock" style={{ whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{`curl -fsSL ${publicEndpoint("/openwa/install.sh")} | sudo bash -s -- '${publicEndpoint(`/api/openwa/pair/${pairCode}`)}'`}</pre>
            <p className="small muted">Ne la partage avec personne : elle permet de relier un serveur à ton Maketia.</p>
          </div>
        )}
      </section>

      <section className="ds-block">
        <h2>Surveillance (gratuite, facultative)</h2>
        <ul className="ds-list">
          <Item ok={has("SENTRY_DSN")} title="Suivi des erreurs" text="SENTRY_DSN (Sentry, GlitchTip ou Bugsink) : tu es prévenu d'une erreur du site, sans e-mail ni numéro de client dedans." />
          <Item ok={has("HC_PING_KEY")} title="Tâches planifiées surveillées" text="HC_PING_KEY (healthchecks.io) : alerte si les relances ou les versements ne tournent plus." />
          <Item ok={has("OPENROUTER_API_KEY", "OPENROUTER_MODEL")} title="Relais de l'IA" text="OPENROUTER_API_KEY et OPENROUTER_MODEL (modèle gratuit) : si le quota de Gemini est atteint, l'écriture des pages continue." />
          <Item ok={has("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY")} title="Anti-robots au paiement" text="Cloudflare Turnstile : NEXT_PUBLIC_TURNSTILE_SITE_KEY et TURNSTILE_SECRET_KEY." />
          <Item ok={false} title="Site surveillé" text="Une sonde UptimeRobot ou Better Stack sur /api/sante. Relances toutes les heures : cron-job.org sur /api/cron/recovery et /api/cron/whatsapp, avec l'en-tête Authorization: Bearer CRON_SECRET." />
        </ul>
      </section>

      <section className="ds-block">
        <h2>Droits de la base de données</h2>
        {dbRole ? (
          <ul className="ds-list">
            <Item ok={!dbRole.superuser} title="Pas de super-utilisateur" text={`Rôle utilisé par l'app : ${dbRole.role}. ${dbRole.superuser ? "Il a tous les droits sur le serveur." : "Il n'a pas les droits de super-utilisateur."}`} />
            <Item ok={!dbRole.createrole && !dbRole.neon_admin} title="Ne peut pas créer d'autres rôles" text={dbRole.neon_admin ? "Le rôle fait partie du groupe d'administration Neon : il peut créer des rôles et des bases. C'est le réglage par défaut de Neon ; un rôle dédié à l'app, sans ces droits, est plus sûr." : dbRole.createrole ? "Le rôle peut créer d'autres rôles." : "Le rôle ne peut pas créer de rôles."} />
            <Item ok={!dbRole.bypassrls} title="Ne contourne pas les règles de lignes" text={dbRole.bypassrls ? "Le rôle ignore les règles de sécurité par ligne." : "Le rôle respecte les règles de sécurité par ligne."} />
            <Item ok={!dbRole.createdb} title="Ne peut pas créer de bases" text={dbRole.createdb ? "Le rôle peut créer des bases de données." : "Le rôle ne peut pas créer de bases."} />
            <Item ok={true} title="Propriétaire des tables" text={dbRole.owns_db ? "Le rôle possède la base : il en a besoin pour appliquer le schéma à chaque mise en ligne." : "Le rôle ne possède pas la base."} />
          </ul>
        ) : (
          <p className="muted">Lecture des droits impossible pour le moment.</p>
        )}
      </section>

      <section className="ds-block">
        <h2>3. Le créateur est payé</h2>
        <ul className="ds-list">
          <Item ok={envFlag("ALLOW_THIRD_PARTY_COLLECTION")} title="Encaissement pour le compte des créateurs" text="Reste désactivé tant qu'un partenaire agréé par la BCEAO n'encaisse et ne reverse pas lui-même, et qu'un juriste n'a pas validé le montage." />
          <Item ok={has("GENIUSPAY_PAYOUT_WALLET_ID") || has("WAVE_PAYOUT_API_KEY")} title="Versements sur Mobile Money" text="Portefeuille de versement du partenaire. À brancher une fois le partenaire choisi." />
          <Item ok={false} title="PI-SPI, le paiement instantané de la BCEAO" text="Maketia ne peut pas s'y raccorder seul : à demander au partenaire de paiement que tu choisiras (paiement par alias, sans donner son numéro)." />
          <Item ok={true} title="Identité vérifiée avant le premier versement" text="Aucun versement ne part vers un vendeur dont la pièce n'est pas validée ici." />
        </ul>
      </section>

      {withdrawals.length > 0 && (
        <section className="ds-block">
          <h2>Retraits à verser</h2>
          <ul className="ds-list">
            {withdrawals.map((w) => (
              <li key={w.id} className="ds-row ds-row-static">
                <span className="ds-row-main">
                  <b>{formatXof(w.amount_xof)} · {w.payout_name ?? w.email}</b>
                  <span className="small muted">{w.operator} {w.mobile} · demandé le {new Date(w.created_at).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "Africa/Abidjan" })}</span>
                  <form action={markPayoutSent} className="ds-inline-form" style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={w.id} />
                    <input name="ref" required maxLength={80} placeholder="Référence du transfert" aria-label="Référence du transfert" />
                    <button type="submit">Marquer comme versé</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
          <p className="small muted">Envoie le montant depuis ton compte de paiement, puis note la référence de l'opérateur : le créateur est prévenu.</p>
        </section>
      )}

      {kyc.length > 0 && (
        <section className="ds-block">
          <h2>Identités à vérifier</h2>
          <ul className="ds-list">
            {kyc.map((k) => (
              <li key={k.id} className="ds-row ds-row-static">
                <span className="ds-row-main">
                  <b>{k.payout_name ?? k.email}</b>
                  <span className="small muted">{k.email} · Mobile Money {k.payout_phone ?? "non renseigné"} · <a href={`/api/kyc/${k.id}`} target="_blank" rel="noreferrer">Voir la pièce</a></span>
                  <form action={reviewKyc} className="ds-inline-form" style={{ marginTop: 8 }}>
                    <input type="hidden" name="creator_id" value={k.id} />
                    <input name="note" placeholder="Motif si refus (facultatif)" aria-label="Motif" />
                    <button type="submit" name="decision" value="approve">Valider</button>
                    <button type="submit" name="decision" value="reject" className="secondary">Refuser</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
          <p className="small muted">Vérifie que le nom de la pièce correspond au titulaire du compte Mobile Money.</p>
        </section>
      )}

      <section className="ds-block">
        <h2>Preuves</h2>
        <div className="ds-stats ds-stats-3">
          <div className="ds-stat"><b>{sales?.n ?? 0}</b><span>Ventes payées confirmées</span></div>
          <div className="ds-stat"><b>{formatXof(sales?.total ?? 0)}</b><span>Encaissé au total</span></div>
          <div className="ds-stat"><b>{payouts?.n ?? 0}</b><span>Versements réussis{payouts?.failed ? ` · ${payouts.failed} échoués` : ""}</span></div>
        </div>
        <p className="small muted">{sales?.last ? `Dernière vente payée : ${new Date(sales.last).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Abidjan" })}.` : "Aucune vente réelle pour l'instant."}</p>
      </section>

      <section className="ds-block">
        <h2>IA de Maketia ce mois-ci</h2>
        <div className="ds-stats ds-stats-3">
          <div className="ds-stat"><b>{ai?.actions ?? 0}</b><span>Actions ({ai?.creators ?? 0} créateurs)</span></div>
          <div className="ds-stat"><b>{((ai?.input ?? 0) + (ai?.output ?? 0)).toLocaleString("fr-FR")}</b><span>Jetons utilisés</span></div>
          <div className="ds-stat"><b>{cost === null ? "—" : `${cost.toFixed(2)} $`}</b><span>Coût estimé</span></div>
        </div>
        <p className="small muted">
          {cost === null
            ? "Pour voir le coût, mets les prix Gemini du moment (dollars par million de jetons) dans GEMINI_PRICE_INPUT_PER_M et GEMINI_PRICE_OUTPUT_PER_M."
            : `Moyenne : ${ai?.actions ? (cost / ai.actions).toFixed(3) : "0"} $ par action.`}{" "}
          Plafond par créateur : AI_ACTIONS_PER_MONTH_NO_SALES (30 par défaut) tant qu'il n'a pas vendu, AI_ACTIONS_PER_MONTH (300) ensuite.
        </p>
      </section>

      <section className="ds-block">
        <h2>Achat test de bout en bout</h2>
        <ol className="launch-steps">
          <li>Mets un produit à 100 FCFA en vente, avec un vrai PDF.</li>
          <li>Paie-le avec ton propre Wave ou Orange Money, depuis un autre téléphone.</li>
          <li>Vérifie : la vente apparaît dans Ventes, l'e-mail d'accès arrive, le PDF porte ton nom, le reçu vérifié s'ouvre.</li>
          <li>Ouvre Mes achats depuis l'e-mail de l'acheteur et retélécharge le fichier.</li>
          <li>Une fois le partenaire de versement branché : vérifie qu'un versement réussi apparaît ici.</li>
        </ol>
      </section>
    </>
  );
}

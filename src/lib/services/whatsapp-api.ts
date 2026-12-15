import "server-only";
// Alertes WhatsApp automatiques au créateur (vente, versement, décision à prendre), s'il les a demandées.
// Deux façons d'envoyer, au choix de Maketia (WHATSAPP_PROVIDER) :
// - « meta » : API WhatsApp Business officielle de Meta, payante au message. WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
//   WHATSAPP_TEMPLATE (modèle validé chez Meta, un seul paramètre {{1}}).
// - « openwa » : passerelle OpenWA hébergée par Maketia sur son propre serveur, gratuite mais non officielle :
//   WhatsApp peut bloquer le numéro relié. OPENWA_URL (https), OPENWA_API_KEY, OPENWA_SESSION.
// Sans WHATSAPP_PROVIDER, Meta est pris s'il est réglé, sinon OpenWA s'il est réglé, sinon rien ne part.
import { envOptional } from "../env.ts";
import { waPhone } from "../core/whatsapp.ts";
import { openWaBase, openWaRequest } from "../core/openwa.ts";

type Provider = "meta" | "openwa";

function metaReady(): boolean {
  return !!(envOptional("WHATSAPP_TOKEN") && envOptional("WHATSAPP_PHONE_NUMBER_ID") && envOptional("WHATSAPP_TEMPLATE"));
}

function openWaReady(): boolean {
  return !!(openWaBase(envOptional("OPENWA_URL")) && envOptional("OPENWA_API_KEY") && envOptional("OPENWA_SESSION"));
}

export function whatsappProvider(): Provider | null {
  const want = (envOptional("WHATSAPP_PROVIDER") ?? "").trim().toLowerCase();
  if (want === "meta") return metaReady() ? "meta" : null;
  if (want === "openwa") return openWaReady() ? "openwa" : null;
  if (metaReady()) return "meta";
  if (openWaReady()) return "openwa";
  return null;
}

export function whatsappApiReady(): boolean {
  return whatsappProvider() !== null;
}

export async function sendWhatsAppAlert(phone: string, text: string): Promise<void> {
  const provider = whatsappProvider();
  if (!provider) return;
  if (provider === "openwa") return sendViaOpenWa(phone, text);
  const to = waPhone(phone);
  if (!to) return;
  const version = envOptional("META_GRAPH_VERSION") ?? "v23.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${envOptional("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${envOptional("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: envOptional("WHATSAPP_TEMPLATE"),
        language: { code: envOptional("WHATSAPP_TEMPLATE_LANG") ?? "fr" },
        components: [{ type: "body", parameters: [{ type: "text", text: text.replace(/\s+/g, " ").slice(0, 900) }] }],
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`WhatsApp ${res.status}`);
}

async function sendViaOpenWa(phone: string, text: string): Promise<void> {
  const req = openWaRequest(
    { url: envOptional("OPENWA_URL") ?? "", apiKey: envOptional("OPENWA_API_KEY") ?? "", session: envOptional("OPENWA_SESSION") ?? "" },
    phone,
    text,
  );
  if (!req) return;
  const res = await fetch(req.url, { ...req.init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`OpenWA ${res.status}`);
}

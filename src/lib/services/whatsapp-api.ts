import "server-only";
// Alertes WhatsApp automatiques par l'API WhatsApp Business (Cloud API de Meta). Meta facture chaque message :
// rien ne part sans WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID et WHATSAPP_TEMPLATE réglés, ni sans l'accord du créateur.
// Le modèle de message (créé et validé chez Meta) doit avoir un seul paramètre dans son texte : {{1}}.
import { envOptional } from "../env.ts";
import { waPhone } from "../core/whatsapp.ts";

export function whatsappApiReady(): boolean {
  return !!(envOptional("WHATSAPP_TOKEN") && envOptional("WHATSAPP_PHONE_NUMBER_ID") && envOptional("WHATSAPP_TEMPLATE"));
}

export async function sendWhatsAppAlert(phone: string, text: string): Promise<void> {
  const to = waPhone(phone);
  if (!to || !whatsappApiReady()) return;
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

import "server-only";
import { envFlag, envOptional } from "../env.ts";
import { geniusPayEnabled } from "./geniuspay.ts";

export type PaymentProvider = "geniuspay" | "paystack";

/** Prestataire utilisé pour les nouvelles commandes : PAYMENT_PROVIDER s'il est réglé, sinon GeniusPay dès que ses clés sont là. */
export function activeProvider(): PaymentProvider {
  const forced = envOptional("PAYMENT_PROVIDER");
  if (forced === "geniuspay" || forced === "paystack") return forced;
  return geniusPayEnabled() ? "geniuspay" : "paystack";
}

/**
 * GeniusPay n'a pas de partage automatique vers le créateur : l'argent arrive sur le compte de la plateforme.
 * On n'encaisse donc pour un créateur tiers que si le cadre légal est en place (garde-fou BCEAO).
 */
export function geniusPayAllowedFor(creator: { is_platform_owner: boolean }): boolean {
  return creator.is_platform_owner || envFlag("ALLOW_THIRD_PARTY_COLLECTION");
}

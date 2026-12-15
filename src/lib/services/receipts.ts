import "server-only";
import { env, envOptional, siteUrl } from "../env.ts";
import { receiptCode, receiptValid } from "../core/receipt.ts";

function secret(): string {
  return envOptional("RECEIPT_SECRET") ?? env("DOWNLOAD_TOKEN_SECRET");
}

export async function receiptUrl(orderId: string): Promise<string> {
  return `${siteUrl()}/recu/${orderId}?v=${await receiptCode(secret(), orderId)}`;
}

export async function receiptOk(orderId: string, code: string): Promise<boolean> {
  return receiptValid(secret(), orderId, code);
}

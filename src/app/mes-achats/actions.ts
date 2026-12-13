"use server";
import { headers } from "next/headers";
import { clientIp } from "@/lib/services/ratelimit.ts";
import { requestBuyerCode, verifyBuyerCode } from "@/lib/services/buyer-access.ts";

export async function askCode(identifier: string) {
  return requestBuyerCode(String(identifier).slice(0, 254), clientIp(await headers()));
}

export async function checkCode(ticket: string, code: string) {
  return verifyBuyerCode(String(ticket).slice(0, 2000), String(code).slice(0, 20));
}

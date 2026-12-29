import { NextResponse } from "next/server";
import { getVapidConfig, isVapidConfigured } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// canSend is true only when the server holds the private key that matches this public key.
export async function GET() {
  return NextResponse.json({ publicKey: getVapidConfig().publicKey, canSend: isVapidConfigured() });
}

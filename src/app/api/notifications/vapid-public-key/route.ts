import { NextResponse } from "next/server";
import { canSendPush, getVapidConfig } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ publicKey: getVapidConfig()?.publicKey ?? null, canSend: canSendPush() });
}

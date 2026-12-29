import { NextResponse } from "next/server";
import { sendDueReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Open on purpose, so a timer can call it without a password. It takes no input,
// and each reminder is claimed before it is sent, so extra calls send nothing twice.
async function run() {
  try {
    await sendDueReminders();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Reminders] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;

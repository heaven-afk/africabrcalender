import { NextRequest, NextResponse } from "next/server";
import { getPushClient } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { endpoint } = await request.json();

    if (!endpoint) {
      return NextResponse.json({ success: false, error: "Missing endpoint." }, { status: 400 });
    }

    const client = getPushClient();
    if (!client) {
      return NextResponse.json({ success: false, error: "Database not configured." }, { status: 503 });
    }

    const { error } = await client
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);

    if (error) {
      console.error("[Push Unsubscribe] Delete error:", error);
      return NextResponse.json({ success: false, error: "Failed to remove subscription." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Unsubscribe] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error." }, { status: 500 });
  }
}

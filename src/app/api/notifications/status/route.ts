import { NextRequest, NextResponse } from "next/server";
import { getPushClient, REMINDERS_ONLY } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST — what this browser is signed up for. The endpoint is a secret only that browser holds.
export async function POST(request: NextRequest) {
  try {
    const { endpoint } = await request.json();
    if (typeof endpoint !== "string" || !endpoint) {
      return NextResponse.json({ success: false, error: "Missing endpoint." }, { status: 400 });
    }
    const client = getPushClient();
    if (!client) return NextResponse.json({ success: false, error: "Database not configured." }, { status: 503 });

    const { data, error } = await client
      .from("push_subscriptions")
      .select("categories, event_ids, is_admin")
      .eq("endpoint", endpoint)
      .maybeSingle();
    if (error) throw error;

    const categories: string[] = data?.categories || [];
    return NextResponse.json({
      success: true,
      subscribed: Boolean(data),
      isAdmin: Boolean(data?.is_admin),
      remindersOnly: categories.includes(REMINDERS_ONLY),
      categories: categories.filter((category) => category !== REMINDERS_ONLY),
      eventIds: data?.event_ids || [],
    });
  } catch (err) {
    console.error("[Push Status] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error." }, { status: 500 });
  }
}

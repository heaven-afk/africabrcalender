import { NextRequest, NextResponse } from "next/server";
import { getPushClient, REMINDERS_ONLY } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST — toggle/add/remove an event ID from a subscriber's event_ids array
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { endpoint, keys, eventId, action = "toggle" } = body;

    if (!endpoint || !eventId) {
      return NextResponse.json(
        { success: false, error: "Missing endpoint or eventId" },
        { status: 400 }
      );
    }

    const client = getPushClient();
    if (!client) {
      return NextResponse.json(
        { success: false, error: "Database not configured" },
        { status: 503 }
      );
    }

    // 1. Fetch current subscription
    const { data: existing, error: fetchErr } = await client
      .from("push_subscriptions")
      .select("endpoint, event_ids")
      .eq("endpoint", endpoint)
      .maybeSingle();

    if (fetchErr) {
      console.error("[Push Remind] Error checking subscription:", fetchErr.message);
      return NextResponse.json({ success: false, error: "Reminder not saved" }, { status: 500 });
    }

    let currentEventIds: string[] = Array.isArray(existing?.event_ids) ? existing.event_ids : [];
    let isReminded = currentEventIds.includes(eventId);

    if (action === "toggle") {
      if (isReminded) {
        currentEventIds = currentEventIds.filter((id) => id !== eventId);
        isReminded = false;
      } else {
        currentEventIds = [...currentEventIds, eventId];
        isReminded = true;
      }
    } else if (action === "add") {
      if (!isReminded) currentEventIds = [...currentEventIds, eventId];
      isReminded = true;
    } else if (action === "remove") {
      currentEventIds = currentEventIds.filter((id) => id !== eventId);
      isReminded = false;
    }

    // 2. If subscription doesn't exist yet, create it with keys if provided
    if (!existing) {
      if (!keys?.p256dh || !keys?.auth) {
        return NextResponse.json(
          { success: false, error: "Subscription keys required for new subscriber" },
          { status: 400 }
        );
      }
      const { error: insertErr } = await client.from("push_subscriptions").upsert(
        {
          endpoint,
          p256dh: keys.p256dh,
          auth: keys.auth,
          categories: [REMINDERS_ONLY],
          event_ids: currentEventIds,
          is_admin: false,
          last_seen_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );
      if (insertErr) {
        console.error("[Push Remind] Insert error:", insertErr.message);
        return NextResponse.json({ success: false, error: "Reminder not saved" }, { status: 500 });
      }
    } else {
      // 3. Update event_ids on existing subscription
      const { error: updateErr } = await client
        .from("push_subscriptions")
        .update({
          event_ids: currentEventIds,
          last_seen_at: new Date().toISOString(),
        })
        .eq("endpoint", endpoint);

      if (updateErr) {
        console.error("[Push Remind] Update error:", updateErr.message);
        return NextResponse.json({ success: false, error: "Reminder not saved" }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, isReminded });
  } catch (err: any) {
    console.error("[Push Remind] Unexpected error:", err);
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500 });
  }
}

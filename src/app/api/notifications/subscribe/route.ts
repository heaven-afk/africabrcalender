import { NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest } from "@/lib/adminAuth";
import { getPushClient } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST — save or update a subscription, PATCH — update categories only
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { endpoint, keys, categories = [], isAdmin = false, oldEndpoint } = body;

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json(
        { success: false, error: "Missing subscription fields." },
        { status: 400 }
      );
    }

    // Admin alerts show submissions that are not public yet.
    if (isAdmin && !(await authorizeAdminRequest(request)).authorized) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 });
    }

    const client = getPushClient();
    if (!client) {
      return NextResponse.json(
        { success: false, error: "Database not configured." },
        { status: 503 }
      );
    }

    // The browser replaced its address: move the saved choices and reminders over to the new one.
    if (typeof oldEndpoint === "string" && oldEndpoint) {
      const { data, error } = await client
        .from("push_subscriptions")
        .update({ endpoint, p256dh: keys.p256dh, auth: keys.auth })
        .eq("endpoint", oldEndpoint)
        .select("endpoint");
      if (error) {
        console.error("[Push Subscribe] Move error:", error);
        return NextResponse.json({ success: false, error: "Failed to save subscription." }, { status: 500 });
      }
      return NextResponse.json({ success: data.length > 0 }, { status: data.length ? 200 : 404 });
    }

    const { error } = await client.from("push_subscriptions").upsert(
      {
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        categories,
        is_admin: isAdmin,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("[Push Subscribe] Upsert error:", error);
      return NextResponse.json({ success: false, error: "Failed to save subscription." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Subscribe] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error." }, { status: 500 });
  }
}

// PATCH — update category preferences for an existing subscription
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { endpoint, categories } = body;

    if (!endpoint || !Array.isArray(categories)) {
      return NextResponse.json(
        { success: false, error: "Missing endpoint or categories." },
        { status: 400 }
      );
    }

    const client = getPushClient();
    if (!client) {
      return NextResponse.json({ success: false, error: "Database not configured." }, { status: 503 });
    }

    const { data, error } = await client
      .from("push_subscriptions")
      .update({ categories })
      .eq("endpoint", endpoint)
      .select("endpoint");

    if (error || !data.length) {
      console.error("[Push Subscribe PATCH] Update error:", error);
      return NextResponse.json({ success: false, error: "Failed to update preferences." }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Subscribe PATCH] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error." }, { status: 500 });
  }
}

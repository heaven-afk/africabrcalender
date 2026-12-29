import { after, NextRequest, NextResponse } from "next/server";
import { getEvents, isKvConfigured, isSupabaseConfigured } from "@/lib/kv";
import { getPublicEvents } from "@/lib/publicEvents";
import { sendDueReminders } from "@/lib/reminders";
import { EventCategory } from "@/types/event";

// Never cache this route — always read fresh data from file/KV/Supabase
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    // Every open calendar asks for events regularly, which doubles as the reminder timer.
    after(() => sendDueReminders().catch((err) => console.error("[Push Reminders] Error:", err)));

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") || undefined;
    const categoryParam = searchParams.get("category");
    const regionParam = searchParams.get("region");

    let events = await getEvents(month);

    // Public feed: Only return approved events (or legacy events without status field)
    events = getPublicEvents(events);

    // Filter by Category if provided
    if (categoryParam) {
      const categories = categoryParam
        .split(",")
        .map((c) => c.trim().toLowerCase()) as EventCategory[];
      events = events.filter((e) => categories.includes(e.category));
    }

    // Filter by Region if provided
    if (regionParam) {
      events = events.filter(
        (e) => e.region && e.region.toLowerCase() === regionParam.toLowerCase()
      );
    }

    return NextResponse.json({
      success: true,
      storage: isSupabaseConfigured()
        ? "Supabase PostgreSQL"
        : isKvConfigured()
        ? "Upstash / Vercel KV"
        : "Local / Temporary Memory",
      isSupabaseActive: isSupabaseConfigured(),
      isKvActive: isKvConfigured(),
      count: events.length,
      month: month || "all",
      data: events,
    });
  } catch (error) {
    console.error("API GET /api/events error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch events" },
      { status: 500 }
    );
  }
}

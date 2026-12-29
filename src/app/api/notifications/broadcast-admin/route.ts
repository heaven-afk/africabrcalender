import { after, NextRequest, NextResponse } from "next/server";
import { authorizeAdminRequest } from "@/lib/adminAuth";
import { getEventById } from "@/lib/kv";
import { notifyAdminsOfSubmission } from "@/lib/push";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Admins only, and only for an event that exists: the message is built from the saved event, never from the request.
export async function POST(request: NextRequest) {
  try {
    const { authorized } = await authorizeAdminRequest(request);
    if (!authorized) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 403 });

    const { id } = await request.json();
    const event = typeof id === "string" && id ? await getEventById(id) : null;
    if (!event) return NextResponse.json({ success: false, error: "Event not found" }, { status: 404 });

    after(() => notifyAdminsOfSubmission(event).catch((err) => console.error("[Push Admin Broadcast] Error:", err)));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Admin Broadcast] Error:", err);
    return NextResponse.json({ success: false, error: "Internal error." }, { status: 500 });
  }
}

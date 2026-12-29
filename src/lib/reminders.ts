/**
 * Event reminders: one message per request, shortly before the event next starts.
 * Safe to run from anywhere and at any time, because a reminder is claimed in the database before it is sent.
 */
import { getEvents } from "@/lib/kv";
import { getPublicEvents } from "@/lib/publicEvents";
import { nextEventStart } from "@/lib/eventTiming";
import { getPushClient, isVapidConfigured, PushSubscriptionRow, sendEventReminder } from "@/lib/push";

const MINUTE = 60_000;
/** How early a reminder may go out, and how late one is still worth sending if no check ran in time. */
const EARLY = 15 * MINUTE;
const LATE = 60 * MINUTE;
const PAGE = 500;

type ReminderRow = PushSubscriptionRow & { event_ids: string[]; last_seen_at: string };

const arrayLiteral = (ids: string[]) => `{${ids.map((id) => `"${id.replace(/(["\\])/g, "\\$1")}"`).join(",")}}`;

let lastRun = 0;

export async function sendDueReminders(now = new Date()): Promise<number> {
  // Local copies and Vercel previews can share the live database, so only the live site may claim reminders.
  const isPreview = Boolean(process.env.VERCEL_ENV) && process.env.VERCEL_ENV !== "production";
  if (process.env.NODE_ENV !== "production" || isPreview || !isVapidConfigured()) return 0;
  if (now.getTime() - lastRun < MINUTE) return 0;
  lastRun = now.getTime();

  const client = getPushClient();
  if (!client) return 0;

  const rows: ReminderRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth, categories, event_ids, is_admin, last_seen_at")
      .neq("event_ids", "{}")
      .order("endpoint")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as ReminderRow[]));
    if (data.length < PAGE) break;
  }
  if (!rows.length) return 0;

  const due = getPublicEvents(await getEvents()).flatMap((event) => {
    const start = nextEventStart(event, new Date(now.getTime() - LATE));
    return start && start.getTime() <= now.getTime() + EARLY ? [{ event, start }] : [];
  });
  if (!due.length) return 0;

  const results = await Promise.all(rows.map(async (row) => {
    // Someone who asks after it has started means the next session, not this one.
    const mine = due.filter(({ event, start }) => row.event_ids.includes(event.id) && start.getTime() > Date.parse(row.last_seen_at));
    if (!mine.length) return 0;

    const ids = new Set(mine.map(({ event }) => event.id));
    const left = row.event_ids.filter((id) => !ids.has(id));
    // Only succeeds if nobody changed the list since it was read, so two checks can never both claim it.
    const { data: claimed, error } = await client
      .from("push_subscriptions")
      .update({ event_ids: left })
      .eq("endpoint", row.endpoint)
      .eq("event_ids", arrayLiteral(row.event_ids))
      .select("endpoint");
    if (error) console.error("[Push Reminders] Claim error:", error.message);
    if (error || !claimed?.length) return 0;

    const failed: string[] = [];
    let sent = 0;
    for (const { event, start } of mine) {
      const outcome = await sendEventReminder(row, event, start, start <= now);
      if (outcome === "sent") sent += 1;
      if (outcome === "failed") failed.push(event.id);
    }
    if (failed.length) {
      // Put it back so the next check tries again while it is still useful.
      await client.from("push_subscriptions")
        .update({ event_ids: [...left, ...failed] })
        .eq("endpoint", row.endpoint)
        .eq("event_ids", arrayLiteral(left));
    }
    return sent;
  }));

  return results.reduce<number>((total, sent) => total + sent, 0);
}

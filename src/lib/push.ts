/**
 * Server-side Web Push notification helpers for Esports Calendar
 */
import { createECDH } from "crypto";
import webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { CalendarEvent } from "@/types/event";
import { getEventTimes, getEventTimezone, getTimezoneLabel, getZonedClock } from "@/lib/eventTiming";

// ─── VAPID Configuration ─────────────────────────────────────────────────────

export function getVapidConfig() {
  const publicKey =
    process.env.VAPID_PUBLIC_KEY ||
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    "BEmDROyPdokhCQ_7bMM-Z8CLlefcwJwNRQmkhxQpX7OvR8KqshQ97aOnj69GQKScq58nziLj8yKzRtYRMCfxpgw";
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:ogadizion01@gmail.com";
  return { publicKey, privateKey, subject };
}

/** True only when the private key is present and belongs to the public key browsers are given. */
export function isVapidConfigured(): boolean {
  const { publicKey, privateKey } = getVapidConfig();
  if (!publicKey || !privateKey) return false;
  try {
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(Buffer.from(privateKey, "base64url"));
    return pair.getPublicKey().equals(Buffer.from(publicKey, "base64url"));
  } catch {
    return false;
  }
}

/** Stored as the only category of someone who asked for an event reminder and nothing else. */
export const REMINDERS_ONLY = "none";

// ─── Supabase client (service role) ─────────────────────────────────────────

export function getPushClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  categories: string[];
  event_ids?: string[];
  is_admin: boolean;
}

// ─── Broadcast helpers ───────────────────────────────────────────────────────

async function sendToSubscription(
  sub: PushSubscriptionRow,
  payload: object
): Promise<void> {
  const { publicKey, privateKey, subject } = getVapidConfig();
  webpush.setVapidDetails(subject, publicKey!, privateKey!);

  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify(payload)
    );
  } catch (err: any) {
    if (err.statusCode === 410 || err.statusCode === 404) {
      const client = getPushClient();
      if (client) {
        await client.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
      }
    }
    throw err;
  }
}

/**
 * Broadcast a push notification for a new/approved event to all matching
 * public subscribers (filtered by their category preferences).
 */
export async function broadcastEventNotification(event: CalendarEvent): Promise<void> {
  if (!isVapidConfigured()) {
    console.log("[Push] VAPID not configured. Skipping broadcast.");
    return;
  }

  const client = getPushClient();
  if (!client) {
    console.log("[Push] Supabase not configured. Skipping broadcast.");
    return;
  }

  const { data: subscriptions, error } = await client
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, categories, is_admin")
    .eq("is_admin", false);

  if (error) {
    console.error("[Push] Failed to fetch subscriptions:", error);
    return;
  }
  if (!subscriptions || subscriptions.length === 0) return;

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://esportscalendar.org").replace(/\/$/, "");
  const eventUrl = `${siteUrl}/?event=${encodeURIComponent(event.id)}&date=${encodeURIComponent(event.startDate)}`;

  const payload = {
    title: event.name,
    body: [event.orgName, event.game].filter(Boolean).join(", "),
    url: eventUrl,
    icon: "/favicon.png",
  };

  const results = await Promise.allSettled(
    subscriptions
      .filter((sub: PushSubscriptionRow) => {
        // Empty categories = subscribed to all; otherwise must include this event's category
        return sub.categories.length === 0 || sub.categories.includes(event.category);
      })
      .map((sub: PushSubscriptionRow) => sendToSubscription(sub, payload))
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  console.log(`[Push] Event broadcast: ${succeeded}/${results.length} delivered for "${event.name}"`);
}

/**
 * Notify admin subscribers that a new event has been submitted for review.
 */
export async function notifyAdminsOfSubmission(event: CalendarEvent): Promise<void> {
  if (!isVapidConfigured()) {
    console.log("[Push] VAPID not configured. Skipping admin notification.");
    return;
  }

  const client = getPushClient();
  if (!client) {
    console.log("[Push] Supabase not configured. Skipping admin notification.");
    return;
  }

  const { data: subscriptions, error } = await client
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth, categories, is_admin")
    .eq("is_admin", true);

  if (error) {
    console.error("[Push] Failed to fetch admin subscriptions:", error);
    return;
  }
  if (!subscriptions || subscriptions.length === 0) return;

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://esportscalendar.org").replace(/\/$/, "");

  const payload = {
    title: "New event submission",
    body: `${event.name} by ${event.orgName} needs review`,
    url: `${siteUrl}/admin`,
    icon: "/favicon.png",
  };

  const results = await Promise.allSettled(
    subscriptions.map((sub: PushSubscriptionRow) => sendToSubscription(sub, payload))
  );

  const succeeded = results.filter((r) => r.status === "fulfilled").length;
  console.log(`[Push] Admin notification: ${succeeded}/${results.length} admins notified for "${event.name}"`);
}

function formatClock(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** Sends one person's reminder. "gone" means that browser is no longer signed up, so there is nothing to retry. */
export async function sendEventReminder(sub: PushSubscriptionRow, event: CalendarEvent, start: Date, started: boolean): Promise<"sent" | "gone" | "failed"> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://esportscalendar.org").replace(/\/$/, "");
  const { startTime } = getEventTimes(event);
  const when = startTime
    ? `${started ? "Started" : "Starts"} at ${formatClock(startTime)} ${getTimezoneLabel(getEventTimezone(event))}`
    : "Starts today";
  try {
    await sendToSubscription(sub, {
      title: event.name,
      body: [when, event.game].filter(Boolean).join(", "),
      url: `${siteUrl}/?event=${encodeURIComponent(event.id)}&date=${getZonedClock(start, getEventTimezone(event)).date}`,
      icon: "/favicon.png",
    });
    return "sent";
  } catch (err: any) {
    if (err?.statusCode === 404 || err?.statusCode === 410) return "gone";
    console.error("[Push] Reminder failed:", err?.statusCode || err?.message);
    return "failed";
  }
}

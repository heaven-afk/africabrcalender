/** Browser side of push notifications, shared by the bell and the event reminder. */

export interface PushStatus {
  subscribed: boolean;
  isAdmin: boolean;
  /** Signed up through an event reminder only, so no alerts for new events. */
  remindersOnly: boolean;
  categories: string[];
  eventIds: string[];
}

function toKeyBytes(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const raw = atob((base64String + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return new Uint8Array([...raw].map((char) => char.charCodeAt(0))) as Uint8Array<ArrayBuffer>;
}

export async function getBrowserSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Throws a message that can be shown to the visitor when anything stops it. */
export async function subscribeBrowser(): Promise<{ endpoint: string; keys: { p256dh: string; auth: string } }> {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("This browser doesn't support notifications.");
  }
  const response = await fetch("/api/notifications/vapid-public-key");
  const { publicKey, canSend } = await response.json();
  if (!response.ok || !publicKey || !canSend) throw new Error("Notifications aren't available right now. Please try again later.");

  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKeyBytes(publicKey) });
  const { keys } = subscription.toJSON();
  return { endpoint: subscription.endpoint, keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" } };
}

/** Calls a notification route and throws unless it really saved. */
export async function callPushApi<T = unknown>(path: string, body: object, method = "POST"): Promise<T> {
  const response = await fetch(`/api/notifications/${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) throw new Error("That didn't save. Please try again.");
  return json as T;
}

export const getPushStatus = (endpoint: string) => callPushApi<PushStatus>("status", { endpoint });

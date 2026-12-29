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

const REPLACED_KEY = "esports-calendar-replaced-push-endpoint";

const supportsPush = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;

async function getServerKey(): Promise<string | null> {
  const response = await fetch("/api/notifications/vapid-public-key");
  const { publicKey, canSend } = await response.json();
  return response.ok && canSend && publicKey ? publicKey : null;
}

const subscribeWith = (registration: ServiceWorkerRegistration, publicKey: string) =>
  registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKeyBytes(publicKey) });

function toDetails(subscription: PushSubscription) {
  const { keys } = subscription.toJSON();
  return { endpoint: subscription.endpoint, keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" } };
}

/**
 * A sign-up only works with the key it was made with. If the site's key has changed since, sign this browser
 * up again and move its saved choices and reminders across. The old address is remembered until that is done.
 */
async function renewSubscription(): Promise<void> {
  if (!supportsPush() || Notification.permission !== "granted") return;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  let subscription = await registration.pushManager.getSubscription();
  let replaced = localStorage.getItem(REPLACED_KEY);
  if (!subscription && !replaced) return;

  const publicKey = await getServerKey();
  if (!publicKey) return;
  const usedKey = subscription?.options.applicationServerKey;
  const wantedKey = toKeyBytes(publicKey);
  if (subscription && usedKey && new Uint8Array(usedKey).some((byte, index) => byte !== wantedKey[index])) {
    replaced = replaced || subscription.endpoint;
    localStorage.setItem(REPLACED_KEY, replaced);
    await subscription.unsubscribe();
    subscription = null;
  }
  if (!replaced) return;

  subscription = subscription || await subscribeWith(registration, publicKey);
  const response = await fetch("/api/notifications/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...toDetails(subscription), oldEndpoint: replaced }),
  });
  // 404 means the old sign-up was already gone, so there is nothing to move.
  if (!response.ok && response.status !== 404) throw new Error("Notifications couldn't be renewed. Please try again.");
  localStorage.removeItem(REPLACED_KEY);
}

let renewal: Promise<void> | null = null;
function renewOnce(): Promise<void> {
  renewal = renewal || renewSubscription().catch((err) => {
    renewal = null;
    throw err;
  });
  return renewal;
}

export async function getBrowserSubscription(): Promise<PushSubscription | null> {
  if (!supportsPush()) return null;
  await renewOnce();
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Throws a message that can be shown to the visitor when anything stops it. */
export async function subscribeBrowser(): Promise<{ endpoint: string; keys: { p256dh: string; auth: string } }> {
  if (!supportsPush()) throw new Error("This browser doesn't support notifications.");
  const publicKey = await getServerKey();
  if (!publicKey) throw new Error("Notifications aren't available right now. Please try again later.");

  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  return toDetails(await getBrowserSubscription() || await subscribeWith(registration, publicKey));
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

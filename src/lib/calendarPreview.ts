import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getEvents } from "./kv";
import { getPublicEvents } from "./publicEvents";
import { getEventsForDay, shareQuery, validDay } from "./utils";

export const getInitialEvents = cache(unstable_cache(
  async () => getPublicEvents(await getEvents()),
  ["public-calendar-events"],
  { revalidate: 30 }
));

export function shorten(text: string, limit: number) {
  const chars = Array.from(text.replace(/\s+/g, " ").trim());
  return chars.length > limit ? chars.slice(0, limit - 1).join("") + "…" : chars.join("");
}

function displayDate(date: string) {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}

export async function getPreview(params: URLSearchParams) {
  const id = params.get("event");
  const day = params.get("day");
  if (!id && !validDay(day)) return null;
  const events = await getInitialEvents();
  if (id) {
    const event = events.find(item => item.id === id);
    if (!event) return null;
    const requested = params.get("date");
    const date = validDay(requested) && getEventsForDay(requested, [event]).length
      ? requested : event.startDate;
    const time = event.startTime || event.recurrence?.startTime;
    const zone = event.recurrence?.timezone || event.location?.timezone;
    const details = [displayDate(date), time && [time, zone].filter(Boolean).join(" "), event.orgName, event.game]
      .filter(Boolean).join(" · ");
    return {
      kind: "event", date, items: [event], query: shareQuery(date, id), title: event.name, label: event.category,
      details, description: shorten([details, event.description].filter(Boolean).join(" — "), 190),
    };
  }
  if (!validDay(day)) return null;
  const schedule = getEventsForDay(day, events).sort((a, b) =>
    (a.startTime || a.recurrence?.startTime || "").localeCompare(b.startTime || b.recurrence?.startTime || "")
  );
  const count = schedule.length + (schedule.length === 1 ? " event" : " events");
  const names = schedule.slice(0, 3).map(item => item.name).join(" · ");
  const details = names + (schedule.length > 3 ? " +" + (schedule.length - 3) + " more" : "");
  return {
    kind: "day", date: day, items: schedule, query: shareQuery(day), title: displayDate(day) + " — Esports schedule",
    label: count, details: details || "No events scheduled",
    description: shorten([count + " on " + displayDate(day), details].filter(Boolean).join(" — "), 190),
  };
}

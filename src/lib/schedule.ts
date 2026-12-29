import type { ElementType } from "react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { Award, Crosshair, Medal, Mic2, Trophy } from "lucide-react";
import type { CalendarEvent, EventCategory } from "@/types/event";
import { getEventTimes, getEventTimezone, getEventTimingStatus, getTimezoneLabel, isEventOccurrenceLive } from "@/lib/eventTiming";

export const CATEGORIES: { id: EventCategory; label: string; plural: string; icon: ElementType }[] = [
  { id: "tournament", label: "Tournament", plural: "Tournaments", icon: Trophy },
  { id: "ranking", label: "Ranking", plural: "Rankings", icon: Medal },
  { id: "scrim", label: "Scrim", plural: "Scrims", icon: Crosshair },
  { id: "award", label: "Awards", plural: "Awards", icon: Award },
  { id: "podcast", label: "Talk", plural: "Talks", icon: Mic2 },
];

export const categoryOf = (id: EventCategory) => CATEGORIES.find((item) => item.id === id) || CATEGORIES[0];

export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");

/** Runs every day of the week, so it is background rhythm and not a date to plan around. */
export const isDaily = (event: CalendarEvent) => new Set(event.recurrence?.daysOfWeek || []).size === 7;

export const byStart = (a: CalendarEvent, b: CalendarEvent) =>
  a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.name.localeCompare(b.name);

export function clock(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

export function timeLabel(event: CalendarEvent, now: Date, withEnd = false) {
  const { startTime, endTime } = getEventTimes(event);
  if (!startTime) return null;
  const range = withEnd && endTime ? `${clock(startTime)} to ${clock(endTime)}` : clock(startTime);
  return `${range} ${getTimezoneLabel(getEventTimezone(event), now)}`;
}

export function dateRange(event: CalendarEvent, withYear = false) {
  if (isDaily(event) && event.endDate >= "2099") return "Every day";
  const start = parseISO(event.startDate);
  const end = parseISO(event.endDate);
  const year = withYear ? ", yyyy" : "";
  if (event.startDate === event.endDate) return format(start, `MMM d${year}`);
  const sameMonth = event.startDate.slice(0, 7) === event.endDate.slice(0, 7);
  const sameYear = event.startDate.slice(0, 4) === event.endDate.slice(0, 4);
  return `${format(start, sameYear ? "MMM d" : `MMM d${year}`)} – ${format(end, `${sameMonth ? "d" : "MMM d"}${year}`)}`;
}

/** What a day's listing says about an event: its time, or how far into its run that day falls. */
export function dayNote(event: CalendarEvent, date: string, now: Date) {
  const time = timeLabel(event, now);
  if (time) return time;
  const length = differenceInCalendarDays(parseISO(event.endDate), parseISO(event.startDate)) + 1;
  if (event.recurrence || length === 1) return "All day";
  return `Day ${differenceInCalendarDays(parseISO(date), parseISO(event.startDate)) + 1} of ${length}`;
}

const liveWord = (event: CalendarEvent) => getEventTimes(event).startTime ? "Live now" : "On now";

export const liveLabel = (event: CalendarEvent, now: Date) =>
  getEventTimingStatus(event, now) === "live" ? liveWord(event) : null;

export const liveLabelOn = (event: CalendarEvent, date: string, now: Date) =>
  isEventOccurrenceLive(event, date, now) ? liveWord(event) : null;

export function startsIn(event: CalendarEvent, now: Date) {
  const days = differenceInCalendarDays(parseISO(event.startDate), now);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days > 1 ? `In ${days} days` : null;
}

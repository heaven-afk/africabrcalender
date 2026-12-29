"use client";

import React, { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { History } from "lucide-react";
import type { CalendarEvent } from "@/types/event";
import { getEventTimingStatus } from "@/lib/eventTiming";
import { byStart, dateRange, dayKey, isDaily, liveLabel, startsIn, timeLabel } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { EventCard } from "./EventCard";

interface Props {
  events: CalendarEvent[];
  now: Date;
  /** The filters already ask for past events, so show them without a second step. */
  includePast: boolean;
  onSelectEvent: (event: CalendarEvent) => void;
}

interface Entry {
  event: CalendarEvent;
  day: string;
  past: boolean;
}

/** Everything ahead as one list: what is on today, then each month, led by the date it starts. */
export const AgendaView: React.FC<Props> = ({ events, now, includePast, onSelectEvent }) => {
  const [showPast, setShowPast] = useState(false);
  const today = dayKey(now);
  const { groups, pastCount } = useMemo(() => {
    const sorted = [...events].sort(byStart);
    const isPast = (event: CalendarEvent) => getEventTimingStatus(event, now) === "past";
    const past = sorted.filter(isPast);
    const ahead = sorted.filter((event) => !isPast(event));
    const onToday = new Set(getEventsForDay(today, ahead));
    const map = new Map<string, Entry[]>();
    const add = (title: string, entry: Entry) => map.set(title, [...(map.get(title) || []), entry]);
    const monthOf = (event: CalendarEvent) => format(parseISO(event.startDate), "MMMM yyyy");

    if (showPast || includePast) past.forEach((event) => add(monthOf(event), { event, day: event.startDate, past: true }));
    onToday.forEach((event) => add("Today", { event, day: today, past: false }));
    ahead.filter((event) => !onToday.has(event)).forEach((event) => add(monthOf(event), { event, day: event.startDate, past: false }));
    return { groups: Array.from(map), pastCount: past.length };
  }, [events, now, today, showPast, includePast]);

  return (
    <section className="hm-list" aria-label="Event agenda">
      {pastCount > 0 && !includePast && (
        <button type="button" className="hm-list__past" onClick={() => setShowPast((value) => !value)}><History aria-hidden="true" />{showPast ? "Hide past events" : `Show ${pastCount} past ${pastCount === 1 ? "event" : "events"}`}</button>
      )}
      {!groups.length && <p className="hm-empty">No upcoming events right now.</p>}
      {groups.map(([title, list]) => (
        <section key={title} className="hm-list__group">
          <h3>{title}</h3>
          <ol>
            {list.map(({ event, day, past }) => {
              const time = timeLabel(event, now);
              return (
                <li key={event.id} className={past ? "is-past" : undefined}>
                  <time dateTime={day} className={day === today ? "is-today" : undefined}><strong>{format(parseISO(day), "d")}</strong><span>{format(parseISO(day), "EEE")}</span></time>
                  <EventCard
                    event={event} live={liveLabel(event, now)}
                    when={[isDaily(event) ? "Every day" : dateRange(event), time].filter(Boolean).join(", ")}
                    aside={!past && day !== today && startsIn(event, now)}
                    onClick={() => onSelectEvent(event)}
                  />
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </section>
  );
};

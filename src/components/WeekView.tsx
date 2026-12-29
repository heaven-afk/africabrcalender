"use client";

import React, { useMemo } from "react";
import { eachDayOfInterval, endOfWeek, format, parseISO, startOfWeek } from "date-fns";
import type { CalendarEvent } from "@/types/event";
import { byStart, categoryOf, dayKey, dayNote, isDaily, liveLabelOn, timeLabel } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { OrgLogo } from "./OrgLogo";

interface Props {
  currentDate: Date;
  events: CalendarEvent[];
  now: Date;
  onSelectEvent: (event: CalendarEvent, day: string) => void;
}

/** A column per day with a card per event. Daily events get a slimmer card at the end, so the rest of the day leads. */
export const WeekView: React.FC<Props> = ({ currentDate, events, now, onSelectEvent }) => {
  const today = dayKey(now);
  const monday = dayKey(startOfWeek(currentDate, { weekStartsOn: 1 }));
  const days = useMemo(() => {
    const start = parseISO(monday);
    return (eachDayOfInterval({ start, end: endOfWeek(start, { weekStartsOn: 1 }) }) as Date[]).map((date) => {
      const key = dayKey(date);
      return { date, key, list: getEventsForDay(key, events).sort((a, b) => Number(isDaily(a)) - Number(isDaily(b)) || byStart(a, b)) };
    });
  }, [monday, events]);

  return (
    <ol className="hm-week" aria-label="Weekly schedule">
      {days.map(({ date, key, list }) => (
        <li key={key} className={key === today ? "is-today" : undefined} aria-current={key === today ? "date" : undefined}>
          <h3><strong>{format(date, "d")}</strong><span>{format(date, "EEEE")}</span></h3>
          {list.length ? list.map((event) => {
            const daily = isDaily(event);
            const live = liveLabelOn(event, key, now);
            return (
              <button type="button" key={event.id} data-cat={event.category} className={`hm-slot ${daily ? "is-daily" : ""}`} onClick={() => onSelectEvent(event, key)}>
                <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="md" />
                <em>{categoryOf(event.category).label}</em>
                <strong>{event.name}</strong>
                <small>{live && <b><i className="ec-live-dot" />{live}</b>}{timeLabel(event, now, !daily) || dayNote(event, key, now)}</small>
              </button>
            );
          }) : <p>No events</p>}
        </li>
      ))}
    </ol>
  );
};

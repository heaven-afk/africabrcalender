"use client";

import React, { useMemo } from "react";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from "date-fns";
import type { CalendarEvent } from "@/types/event";
import { byStart, categoryOf, dayKey, isDaily, liveLabelOn } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { OrgLogo } from "./OrgLogo";

interface Props {
  currentDate: Date;
  selectedDay: string | null;
  events: CalendarEvent[];
  now: Date;
  onSelectDay: (day: string) => void;
  onSelectEvent: (event: CalendarEvent, day: string) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_EVENTS = 4;

/**
 * Each day lists what is on by logo and name, with the type as a small dot on the logo, in the colour of the key above. Dated events come first,
 * so a run keeps its place from day to day; daily events sit below in a softer tone.
 */
export const MonthView: React.FC<Props> = ({ currentDate, selectedDay, events, now, onSelectDay, onSelectEvent }) => {
  const today = dayKey(now);
  const month = format(currentDate, "yyyy-MM");

  const days = useMemo(() => {
    const first = parseISO(`${month}-01`);
    const range = eachDayOfInterval({
      start: startOfWeek(startOfMonth(first), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(first), { weekStartsOn: 1 }),
    }) as Date[];
    return range.map((date) => {
      const key = dayKey(date);
      const list = getEventsForDay(key, events).sort(byStart);
      return { date, key, dated: list.filter((event) => !isDaily(event)), daily: list.filter(isDaily) };
    });
  }, [month, events]);

  const chip = (event: CalendarEvent, key: string) => {
    const { label } = categoryOf(event.category);
    return (
      <button
        type="button" key={event.id} className={`hm-chip ${isDaily(event) ? "is-daily" : ""} ${liveLabelOn(event, key, now) ? "is-live" : ""}`} data-cat={event.category}
        title={`${event.name} (${label})`} aria-label={`Open ${event.name}, ${label}`}
        onClick={() => onSelectEvent(event, key)}
      ><span className="hm-chip__logo"><OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="sm" /></span><span className="hm-chip__name">{event.name}</span></button>
    );
  };

  return (
    <section className="hm-month" aria-label={format(currentDate, "MMMM yyyy")}>
      <div className="hm-month__weekdays" aria-hidden="true">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="hm-days">
        {days.map(({ date, key, dated, daily }) => {
          const list = [...dated, ...daily];
          const fits = list.length <= MAX_EVENTS;
          const shown = fits ? list : [...dated.slice(0, MAX_EVENTS - 1 - Math.min(daily.length, 1)), ...daily.slice(0, 1)];
          return (
            <div
              key={key}
              className={`hm-day ${isSameMonth(date, currentDate) ? "" : "is-outside"} ${key === today ? "is-today" : ""} ${key < today ? "is-past" : ""} ${key === selectedDay ? "is-selected" : ""}`}
            >
              <button
                type="button" className="hm-day__pick" onClick={() => onSelectDay(key)}
                aria-haspopup="dialog"
                aria-current={key === today ? "date" : undefined}
                aria-label={`${format(date, "EEEE, MMMM d")}, ${list.length ? list.map((event) => event.name).join(", ") : "no events"}`}
              ><span>{format(date, "d")}</span></button>
              {shown.map((event) => chip(event, key))}
              {!fits && <span className="hm-day__more">+{list.length - shown.length}<i> more</i></span>}
            </div>
          );
        })}
      </div>
    </section>
  );
};

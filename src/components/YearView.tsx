"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { eachDayOfInterval, endOfMonth, format, getDay, startOfMonth } from "date-fns";
import type { CalendarEvent, EventCategory } from "@/types/event";
import { byStart, dayKey, isDaily } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { OrgLogo } from "./OrgLogo";

interface Props {
  year: number;
  events: CalendarEvent[];
  now: Date;
  onSelectMonth: (month: Date) => void;
}

const MAX_LOGOS = 4;

/** Twelve small months. Logos say what is on in each, and dots under the dates say when, in the colour of the type. */
export const YearView: React.FC<Props> = ({ year, events, now, onSelectMonth }) => {
  const root = useRef<HTMLElement>(null);
  const today = dayKey(now);

  // On small screens the present month can be far down the page, so start there.
  useEffect(() => {
    const current = root.current?.querySelector(".is-current");
    if (current && current.getBoundingClientRect().bottom > window.innerHeight) current.scrollIntoView({ block: "center", behavior: "instant" });
  }, [year]);

  const months = useMemo(() => {
    // Daily events would put a dot under every date, so they only show when nothing else does.
    const dated = events.filter((event) => !isDaily(event));
    const shown = dated.length ? dated : events;
    return Array.from({ length: 12 }, (_, index) => {
      const month = new Date(year, index, 1);
      const days = (eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) }) as Date[]).map((day) => {
        const key = dayKey(day);
        const types: EventCategory[] = Array.from(new Set(getEventsForDay(key, shown).sort(byStart).map((event) => event.category)));
        return { key, number: format(day, "d"), types: types.slice(0, 3) };
      });
      const from = days[0].key;
      const to = days[days.length - 1].key;
      return { month, days, offset: (getDay(month) + 6) % 7, list: shown.filter((event) => event.startDate <= to && event.endDate >= from).sort(byStart) };
    });
  }, [year, events]);

  return (
    <section className="hm-year" ref={root} aria-label={`${year} calendar`}>
      {months.map(({ month, days, offset, list }) => {
        const logos = list.length > MAX_LOGOS ? list.slice(0, MAX_LOGOS - 1) : list;
        return (
          <button
            type="button" key={month.getMonth()} onClick={() => onSelectMonth(month)}
            className={today.startsWith(format(month, "yyyy-MM")) ? "is-current" : undefined}
            aria-label={`Open ${format(month, "MMMM yyyy")}, ${list.length ? list.map((event) => event.name).join(", ") : "no events"}`}
          >
            <span className="hm-year__name">
              <strong>{format(month, "MMMM")}</strong>
              <span>
                {logos.map((event) => <OrgLogo key={event.id} orgName={event.orgName} logoUrl={event.orgLogoUrl} size="sm" />)}
                {list.length > logos.length && <small>+{list.length - logos.length}</small>}
              </span>
            </span>
            <span className="hm-year__days" aria-hidden="true">
              {days.map(({ key, number, types }, index) => (
                <span key={key} className={`${types.length ? "has-events" : ""} ${key === today ? "is-today" : ""}`} style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}>
                  <b>{number}</b><i>{types.map((type) => <em key={type} data-cat={type} />)}</i>
                </span>
              ))}
            </span>
          </button>
        );
      })}
    </section>
  );
};

"use client";

import React from "react";
import { format, parseISO } from "date-fns";
import type { CalendarEvent } from "@/types/event";
import { byStart, categoryOf, dayKey, dayNote, isDaily, liveLabelOn } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { OrgLogo } from "./OrgLogo";
import { ShareButton } from "./ShareButton";

interface Props {
  day: string;
  events: CalendarEvent[];
  now: Date;
  onSelectEvent: (event: CalendarEvent, day: string) => void;
}

export const DayPanel: React.FC<Props> = ({ day, events, now, onSelectEvent }) => {
  const date = parseISO(day);
  const list = getEventsForDay(day, events).sort((a, b) => Number(isDaily(a)) - Number(isDaily(b)) || byStart(a, b));

  return (
    <aside className="hm-agenda" id="day-panel" aria-label="Today">
      <header>
        <h3 aria-live="polite"><span>{day === dayKey(now) ? "Today, " : ""}{format(date, "EEEE")}</span>{format(date, "MMMM d")}</h3>
        <ShareButton date={day} title={format(date, "'Esports schedule for' MMMM d, yyyy")} />
      </header>
      {list.length ? list.map((event) => {
        const { icon: Icon, label } = categoryOf(event.category);
        const live = liveLabelOn(event, day, now);
        return (
          <button type="button" className="hm-event" key={event.id} onClick={() => onSelectEvent(event, day)}>
            <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="md" />
            <span>
              <strong>{event.name}</strong>
              <small><em data-cat={event.category}><Icon aria-hidden="true" />{label}</em>{live && <b><i className="ec-live-dot" />{live}</b>}{dayNote(event, day, now)}</small>
            </span>
          </button>
        );
      }) : <p>Nothing scheduled.</p>}
    </aside>
  );
};

"use client";

import React, { useEffect, useRef } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { CalendarEvent } from "@/types/event";
import { byStart, categoryOf, dayKey, dayNote, isDaily, liveLabelOn } from "@/lib/schedule";
import { getEventsForDay } from "@/lib/utils";
import { OrgLogo } from "./OrgLogo";
import { ShareButton } from "./ShareButton";

interface Props {
  day: string | null;
  events: CalendarEvent[];
  now: Date;
  /** An event is open on top, so Escape belongs to it. */
  covered: boolean;
  onDayChange: (day: string) => void;
  onSelectEvent: (event: CalendarEvent, day: string) => void;
  onClose: () => void;
}

export const DayModal: React.FC<Props> = ({ day, events, now, covered, onDayChange, onSelectEvent, onClose }) => {
  const dialogRef = useRef<HTMLElement>(null);
  const open = Boolean(day);

  useEffect(() => { if (open) dialogRef.current?.focus(); }, [open]);

  useEffect(() => {
    if (!open || covered) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, covered, onClose]);

  if (!day) return null;
  const date = parseISO(day);
  const today = dayKey(now);
  const list = getEventsForDay(day, events).sort((a, b) => Number(isDaily(a)) - Number(isDaily(b)) || byStart(a, b));
  const count = list.length === 1 ? "1 event" : `${list.length} events`;

  return (
    <div className="dl-backdrop" onMouseDown={onClose}>
      <section className="dl-dialog dy-dialog" ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="day-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="dy-bar">
          <button type="button" className="dl-round" onClick={() => onDayChange(dayKey(addDays(date, -1)))} aria-label="Previous day"><ChevronLeft aria-hidden="true" /></button>
          <button type="button" className="dl-round" onClick={() => onDayChange(dayKey(addDays(date, 1)))} aria-label="Next day"><ChevronRight aria-hidden="true" /></button>
          <span />
          <ShareButton date={day} title={format(date, "'Esports schedule for' MMMM d, yyyy")} />
          <button type="button" className="dl-round" onClick={onClose} aria-label="Close day"><X aria-hidden="true" /></button>
        </header>
        <div className="dy-title" aria-live="polite">
          <h2 id="day-title">{format(date, "MMMM d")}</h2>
          <p>{day === today ? "Today, " : ""}{format(date, "EEEE")}{list.length > 0 && <span>{count}</span>}</p>
        </div>
        <div className="dy-list">
          {list.length ? list.map((event) => {
            const { label } = categoryOf(event.category);
            const live = liveLabelOn(event, day, now);
            return (
              <button type="button" key={event.id} onClick={() => onSelectEvent(event, day)}>
                <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="lg" />
                <span>
                  <strong>{event.name}</strong>
                  <small>{event.orgName}</small>
                </span>
                <span className="dy-when">
                  {live ? <b><i className="ec-live-dot" />{live}</b> : <b>{dayNote(event, day, now)}</b>}
                  <em data-cat={event.category}>{label}</em>
                </span>
              </button>
            );
          }) : <p>Nothing scheduled for this day.</p>}
        </div>
      </section>
    </div>
  );
};

"use client";

import React from "react";
import { ShareButton } from "./ShareButton";
import { format, parseISO } from "date-fns";
import { X, ArrowUpRight, CalendarDays, Medal, Trophy, Crosshair, Award, Mic2 } from "lucide-react";
import { CalendarEvent } from "@/types/event";
import { isEventOccurrenceLive } from "@/lib/eventTiming";

interface DayDetailPopoverProps {
  date: string | null;
  events: CalendarEvent[];
  onClose: () => void;
  onSelectEvent: (event: CalendarEvent) => void;
  now: Date;
}

const ICONS = { ranking: Medal, tournament: Trophy, scrim: Crosshair, award: Award, podcast: Mic2 };

export const DayDetailPopover: React.FC<DayDetailPopoverProps> = ({ date, events, now, onClose, onSelectEvent }) => {
  if (!date) return null;
  return (
    <div className="drawer-backdrop animate-fadeIn" onMouseDown={onClose}>
      <aside className="day-drawer" role="dialog" aria-modal="true" aria-labelledby="day-drawer-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="drawer-header">
          <span><CalendarDays /> Day schedule</span>
          <ShareButton date={date} title={format(parseISO(date), "'Esports schedule for' MMMM d, yyyy")} />
          <button onClick={onClose} aria-label="Close day schedule"><X /></button>
        </header>
        <div className="day-drawer__heading">
          <p>{format(parseISO(date), "EEEE")}</p>
          <h2 id="day-drawer-title">{format(parseISO(date), "MMMM d")}</h2>
          <span>{format(parseISO(date), "yyyy")} · {events.length} {events.length === 1 ? "event" : "events"}</span>
        </div>
        <div className="day-event-list">
          {!events.length && <p className="p-4 text-sm text-neutral-400">No events scheduled for this day.</p>}
          {events.map((event) => {
            const Icon = ICONS[event.category];
            return (
              <button key={event.id} onClick={() => { onSelectEvent(event); onClose(); }} className={`day-event day-event--${event.category}`}>
                {event.orgLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="day-event__logo" src={event.orgLogoUrl} alt={`${event.orgName} logo`} loading="lazy" decoding="async" />
                ) : <span className="day-event__logo day-event__logo--fallback"><Icon /></span>}
                <span className="day-event__copy">
                  <small><Icon />{event.category}{isEventOccurrenceLive(event, date, now) ? " · Live" : ""}{event.game ? ` · ${event.game}` : ""}</small>
                  <strong>{event.name}</strong>
                  <span>{event.orgName}{event.region ? ` · ${event.region}` : ""}</span>
                </span>
                <span className="day-event__aside"><strong>{event.startTime || event.recurrence?.startTime || "All day"}</strong>{(event.endTime || event.recurrence?.endTime)&&<small>to {event.endTime || event.recurrence?.endTime}</small>}</span>
                <ArrowUpRight className="day-event__arrow" />
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
};

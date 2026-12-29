"use client";

import React, { useMemo } from "react";
import type { CalendarEvent } from "@/types/event";
import { getEventTimingStatus } from "@/lib/eventTiming";
import { byStart, dateRange, isDaily, liveLabel, startsIn, timeLabel } from "@/lib/schedule";
import { OrgLogo } from "./OrgLogo";

interface Props {
  events: CalendarEvent[];
  now: Date;
  onSelectEvent: (event: CalendarEvent, day: string | null) => void;
}

/** The event on now, or else the next one to start. */
export const NextUp: React.FC<Props> = ({ events, now, onSelectEvent }) => {
  const event = useMemo(() => {
    const open = events
      .filter((item) => !isDaily(item))
      .map((item) => ({ item, status: getEventTimingStatus(item, now) }))
      .filter(({ status }) => status !== "past")
      .sort((a, b) => Number(b.status === "live") - Number(a.status === "live") || byStart(a.item, b.item));
    return open[0]?.item;
  }, [events, now]);

  if (!event) return null;
  const live = liveLabel(event, now);
  const time = timeLabel(event, now);
  return (
    <section className="hm-next" aria-label="Next up">
      <h3>{live ? <><i className="ec-live-dot" />{live}</> : "Next up"}</h3>
      <button type="button" className="hm-event" onClick={() => onSelectEvent(event, null)}>
        <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="md" />
        <span>
          <strong>{event.name}</strong>
          <small>{[!live && startsIn(event, now), dateRange(event), time].filter(Boolean).join(", ")}</small>
        </span>
      </button>
    </section>
  );
};

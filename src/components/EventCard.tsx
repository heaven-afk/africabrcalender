import React from "react";
import type { CalendarEvent } from "@/types/event";
import { categoryOf } from "@/lib/schedule";
import { OrgLogo } from "./OrgLogo";

interface Props {
  event: CalendarEvent;
  /** When it is on: the first thing read. */
  when: React.ReactNode;
  live?: string | null;
  aside?: React.ReactNode;
  onClick: () => void;
}

/** One event at full size: its artwork, then when, what, and where. */
export const EventCard: React.FC<Props> = ({ event, when, live, aside, onClick }) => (
  <button type="button" className="hm-card" data-cat={event.category} onClick={onClick}>
    <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="lg" />
    <span className="hm-card__copy">
      <span className="hm-card__when">{live && <b><i className="ec-live-dot" />{live}</b>}{when}</span>
      <strong>{event.name}</strong>
      <small><em>{categoryOf(event.category).label}</em>{[event.game, event.region].filter(Boolean).join(", ")}</small>
    </span>
    {aside && <span className="hm-card__aside">{aside}</span>}
  </button>
);

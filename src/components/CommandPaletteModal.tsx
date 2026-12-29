"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Search, X } from "lucide-react";
import { CalendarEvent } from "@/types/event";
import { getEventTimingStatus } from "@/lib/eventTiming";
import { byStart, categoryOf, dateRange, isDaily } from "@/lib/schedule";
import { ViewMode, VIEWS } from "./CalendarToolbar";
import { OrgLogo } from "./OrgLogo";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  events: CalendarEvent[];
  now: Date;
  onViewChange: (v: ViewMode) => void;
  onSelectEvent: (e: CalendarEvent) => void;
}

type ResultItem =
  | { kind: "view"; id: ViewMode; label: string; icon: React.ElementType }
  | { kind: "event"; event: CalendarEvent };

export const CommandPaletteModal: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  events,
  now,
  onViewChange,
  onSelectEvent,
}) => {
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const results = useMemo<ResultItem[]>(() => {
    const q = query.toLowerCase().trim();

    const viewResults: ResultItem[] = VIEWS.filter(
      (v) => !q || v.label.toLowerCase().includes(q)
    ).map((v) => ({ kind: "view", ...v }));

    const eventResults: ResultItem[] = events
      .filter((e) => {
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.orgName.toLowerCase().includes(q) ||
          (e.game || "").toLowerCase().includes(q) ||
          (e.stage || "").toLowerCase().includes(q) ||
          (e.region || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const past = Number(getEventTimingStatus(a, now) === "past") - Number(getEventTimingStatus(b, now) === "past");
        return past || byStart(a, b);
      })
      .slice(0, 12)
      .map((e) => ({ kind: "event", event: e }));

    return [...eventResults, ...viewResults];
  }, [query, events, now]);

  const moveCursor = (next: number) => {
    setCursor(next);
    requestAnimationFrame(() => listRef.current?.querySelector(".is-cursor")?.scrollIntoView({ block: "nearest", behavior: "instant" }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveCursor(Math.max(0, Math.min(cursor + 1, results.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveCursor(Math.max(cursor - 1, 0));
    } else if (e.key === "Enter") {
      const item = results[cursor];
      if (!item) return;
      if (item.kind === "view") {
        onViewChange(item.id);
        onClose();
      } else {
        onSelectEvent(item.event);
        onClose();
      }
    }
  };

  if (!open) return null;

  const groupOf = (item: ResultItem) => item.kind === "view" ? "Switch view" : getEventTimingStatus(item.event, now) === "past" ? "Past events" : "On now and coming up";

  return (
    <div className="ec-palette-backdrop" onMouseDown={onClose}>
      <div className="ec-palette" role="dialog" aria-modal="true" aria-label="Search events" onMouseDown={(e) => e.stopPropagation()}>
        <div className="ec-palette__search">
          <Search aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
            onKeyDown={handleKeyDown}
            placeholder="Search events, organizers or games"
            aria-label="Search events"
          />
          <button type="button" className="dl-close" onClick={onClose} aria-label="Close search"><X aria-hidden="true" /></button>
        </div>
        <div className="ec-palette__results" ref={listRef}>
          {results.map((item, index) => {
            const group = groupOf(item);
            const heading = (index === 0 || groupOf(results[index - 1]) !== group) && <h3>{group}</h3>;
            const row = { type: "button" as const, className: `ec-result ${index === cursor ? "is-cursor" : ""}`, onMouseEnter: () => setCursor(index) };
            return item.kind === "event" ? (
              <React.Fragment key={item.event.id}>
                {heading}
                <button {...row} onClick={() => { onSelectEvent(item.event); onClose(); }}>
                  <OrgLogo orgName={item.event.orgName} logoUrl={item.event.orgLogoUrl} size="md" />
                  <span><strong>{item.event.name}</strong><small>{item.event.orgName}</small></span>
                  <span data-cat={item.event.category}>{isDaily(item.event) ? "Every day" : dateRange(item.event)}<em>{categoryOf(item.event.category).label}</em></span>
                </button>
              </React.Fragment>
            ) : (
              <React.Fragment key={item.id}>
                {heading}
                <button {...row} onClick={() => { onViewChange(item.id); onClose(); }}><item.icon aria-hidden="true" /><span><strong>{item.label}</strong></span></button>
              </React.Fragment>
            );
          })}
          {results.length === 0 && <p>Nothing matches &ldquo;{query}&rdquo;</p>}
        </div>
      </div>
    </div>
  );
};

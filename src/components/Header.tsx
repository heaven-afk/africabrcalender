"use client";

import React from "react";
import { CalendarPlus, Plus, Search } from "lucide-react";
import { VIEWS, ViewMode } from "./CalendarToolbar";
import { AddIcon } from "./NavIcons";
import { NotificationBell } from "./NotificationBell";

interface HeaderProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onToday: () => void;
  onSearch: () => void;
  onExport: () => void;
  onBookEvent: () => void;
}

export const Header: React.FC<HeaderProps> = ({ view, onViewChange, onToday, onSearch, onExport, onBookEvent }) => (
  <>
    <header className="hm-header">
      <div className="hm-header__inner">
        <button type="button" className="hm-brand" onClick={onToday} aria-label="Esports Calendar, go to today">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/esports-calendar-logo.png" alt="" />
        </button>
        <nav className="hm-nav" aria-label="Calendar views" data-tour="views">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} onClick={() => onViewChange(id)} aria-current={view === id ? "page" : undefined}><Icon active={view === id} />{label}</button>
          ))}
        </nav>
        <div className="hm-header__tools">
          <button type="button" className="hm-tool" onClick={onSearch} aria-label="Search events" title="Search events (Ctrl K)" data-tour="search"><Search aria-hidden="true" /></button>
          <button type="button" className="hm-tool" onClick={onExport} aria-label="Add the schedule to your calendar" title="Add the schedule to your calendar" data-tour="export"><CalendarPlus aria-hidden="true" /></button>
          <NotificationBell />
        </div>
        <button type="button" className="hm-add" onClick={onBookEvent}><Plus aria-hidden="true" />Add event</button>
      </div>
    </header>
    <nav className="hm-tabs" aria-label="Calendar views" data-tour="views">
      {VIEWS.map(({ id, label, icon: Icon }, index) => (
        <React.Fragment key={id}>
          {index === 2 && <button type="button" className="hm-tabs__add" onClick={onBookEvent} aria-label="Add event"><AddIcon /></button>}
          <button type="button" onClick={() => onViewChange(id)} aria-current={view === id ? "page" : undefined}><Icon active={view === id} />{label}</button>
        </React.Fragment>
      ))}
    </nav>
  </>
);

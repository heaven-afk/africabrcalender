"use client";

import React from "react";
import { endOfWeek, format, isSameMonth, isSameYear, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EventFilters, FilterMenu } from "./FilterMenu";
import { AgendaIcon, MonthIcon, NavIconProps, WeekIcon, YearIcon } from "./NavIcons";

export type ViewMode = "month" | "week" | "agenda" | "year";

export const VIEWS: { id: ViewMode; label: string; icon: React.FC<NavIconProps> }[] = [
  { id: "month", label: "Month", icon: MonthIcon },
  { id: "week", label: "Week", icon: WeekIcon },
  { id: "agenda", label: "Agenda", icon: AgendaIcon },
  { id: "year", label: "Year", icon: YearIcon },
];

interface Props {
  view: ViewMode;
  currentDate: Date;
  onStep: (direction: 1 | -1) => void;
  onToday: () => void;
  filters: EventFilters;
  onFiltersChange: (filters: EventFilters) => void;
  games: string[];
  regions: string[];
  /** Sits beside the filters. */
  children?: React.ReactNode;
}

function heading(view: ViewMode, date: Date): [string, string] {
  if (view === "agenda") return ["Agenda", ""];
  if (view === "year") return [format(date, "yyyy"), ""];
  if (view === "month") return [format(date, "MMMM"), format(date, "yyyy")];
  const start = startOfWeek(date, { weekStartsOn: 1 });
  const end = endOfWeek(date, { weekStartsOn: 1 });
  const from = format(start, isSameYear(start, end) ? "MMM d" : "MMM d, yyyy");
  return [`${from} – ${format(end, isSameMonth(start, end) ? "d" : "MMM d")}`, format(end, "yyyy")];
}

export const CalendarToolbar: React.FC<Props> = ({ view, currentDate, onStep, onToday, filters, onFiltersChange, games, regions, children }) => {
  const [title, year] = heading(view, currentDate);
  return (
    <div className="hm-top">
      <h2 aria-live="polite">{title}{year && <> <span>{year}</span></>}</h2>
      {view !== "agenda" && (
        <div className="hm-controls">
          <button type="button" onClick={() => onStep(-1)} aria-label={`Previous ${view}`}><ChevronLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => onStep(1)} aria-label={`Next ${view}`}><ChevronRight aria-hidden="true" /></button>
          <button type="button" className="hm-controls__today" onClick={onToday}>Today</button>
        </div>
      )}
      {children}
      <FilterMenu filters={filters} onChange={onFiltersChange} games={games} regions={regions} />
    </div>
  );
};

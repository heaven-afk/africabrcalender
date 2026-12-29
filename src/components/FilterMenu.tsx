"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, SlidersHorizontal, X } from "lucide-react";
import type { EventCategory } from "@/types/event";
import { CATEGORIES } from "@/lib/schedule";
import { GAME_OPTIONS } from "@/lib/eventCatalog";

export type TimingFilter = "all" | "live" | "upcoming" | "past";

/** An empty list means "everything" for that filter. */
export interface EventFilters {
  categories: EventCategory[];
  games: string[];
  regions: string[];
  timing: TimingFilter;
}

export const NO_FILTERS: EventFilters = { categories: [], games: [], regions: [], timing: "all" };

export const toggleCategory = (filters: EventFilters, id: EventCategory): EventFilters => ({
  ...filters,
  categories: filters.categories.includes(id) ? filters.categories.filter((item) => item !== id) : [...filters.categories, id],
});

export const activeFilterCount = (filters: EventFilters) =>
  filters.categories.length + filters.games.length + filters.regions.length + Number(filters.timing !== "all");

const TIMINGS: { id: TimingFilter; label: string }[] = [
  { id: "all", label: "Any time" }, { id: "live", label: "On now" }, { id: "upcoming", label: "Upcoming" }, { id: "past", label: "Past" },
];

interface Props {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
  games: string[];
  regions: string[];
}

export const FilterMenu: React.FC<Props> = ({ filters, onChange, games, regions }) => {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const active = activeFilterCount(filters);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const onPress = (event: MouseEvent) => { if (!isMobile && !root.current?.contains(event.target as Node)) setOpen(false); };
    const overflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPress);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPress);
    };
  }, [open, isMobile]);

  const toggle = (key: "games" | "regions", value: string) => {
    const list = filters[key];
    onChange({ ...filters, [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] });
  };

  const panel = (
    <div className="ec-filter-panel" role="dialog" aria-label="Filter events">
      <header>
        <strong>Filters</strong>
        {active > 0 && <button type="button" className="ec-text-button" onClick={() => onChange(NO_FILTERS)}>Clear all</button>}
        <button type="button" className="ec-icon-button" onClick={() => setOpen(false)} aria-label="Close filters"><X aria-hidden="true" /></button>
      </header>
      <div className="ec-filter-panel__body">
        <fieldset>
          <legend>Type</legend>
          {CATEGORIES.map(({ id, plural, icon: Icon }) => (
            <button type="button" className="ec-choice" key={id} aria-pressed={filters.categories.includes(id)} onClick={() => onChange(toggleCategory(filters, id))}><Icon aria-hidden="true" />{plural}</button>
          ))}
        </fieldset>
        <fieldset>
          <legend>When</legend>
          {TIMINGS.map(({ id, label }) => (
            <button type="button" className="ec-choice" key={id} aria-pressed={filters.timing === id} onClick={() => onChange({ ...filters, timing: id })}>{label}</button>
          ))}
        </fieldset>
        {games.length > 0 && <fieldset>
          <legend>Game</legend>
          {games.map((game) => {
            const logo = GAME_OPTIONS.find((item) => item.value === game)?.logo;
            return (
              <button type="button" className="ec-choice" key={game} aria-pressed={filters.games.includes(game)} onClick={() => toggle("games", game)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {logo && <img src={logo} alt="" />}{game}
              </button>
            );
          })}
        </fieldset>}
        {regions.length > 0 && <fieldset>
          <legend>Region</legend>
          {regions.map((region) => <button type="button" className="ec-choice" key={region} aria-pressed={filters.regions.includes(region)} onClick={() => toggle("regions", region)}>{region}</button>)}
        </fieldset>}
      </div>
      <footer><button type="button" className="ec-button ec-button--primary" onClick={() => setOpen(false)}><Check aria-hidden="true" />Show events</button></footer>
    </div>
  );

  return (
    <div className="ec-filter" data-tour="filters" ref={root}>
      <button type="button" className={`hm-filter ${active ? "is-active" : ""}`} onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={active ? `Filters, ${active} active` : "Filters"}>
        <SlidersHorizontal aria-hidden="true" /><span>Filters</span>{active > 0 && <b>{active}</b>}
      </button>
      {open && (isMobile
        ? createPortal(<div className="ec-sheet" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>{panel}</div>, document.body)
        : panel)}
    </div>
  );
};

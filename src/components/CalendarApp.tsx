"use client";

import React, {
  useState, useEffect, useMemo, useCallback, useRef,
} from "react";
import { addMonths, addWeeks, addYears, getYear } from "date-fns";
import { CircleAlert, RefreshCw, SearchX } from "lucide-react";
import { AgendaView } from "@/components/AgendaView";
import { BookEventModal } from "@/components/BookEventModal";
import { CalendarToolbar, ViewMode } from "@/components/CalendarToolbar";
import { CommandPaletteModal } from "@/components/CommandPaletteModal";
import { DayModal } from "@/components/DayModal";
import { DayPanel } from "@/components/DayPanel";
import { EventModal } from "@/components/EventModal";
import { ExportModal } from "@/components/ExportModal";
import { activeFilterCount, EventFilters, NO_FILTERS } from "@/components/FilterMenu";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { MonthView } from "@/components/MonthView";
import { NextUp } from "@/components/NextUp";
import { TypeList } from "@/components/TypeList";
import { WalkthroughModal } from "@/components/WalkthroughModal";
import { WeekView } from "@/components/WeekView";
import { YearView } from "@/components/YearView";
import { CalendarEvent } from "@/types/event";
import { getEventsForDay, validDay } from "@/lib/utils";
import { getEventTimingStatus } from "@/lib/eventTiming";
import { dayKey } from "@/lib/schedule";
import { trackAnalyticsEvent } from "@/lib/analytics-client";

interface CalendarAppProps {
  initialEvents: CalendarEvent[];
  initialLoadError?: boolean;
}

export default function CalendarApp({ initialEvents, initialLoadError = false }: CalendarAppProps) {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [now, setNow] = useState<Date>(() => new Date());
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [filters, setFilters] = useState<EventFilters>(NO_FILTERS);

  // Data
  const [allEvents, setAllEvents] = useState<CalendarEvent[]>(initialEvents);
  const [loadError, setLoadError] = useState<string | null>(initialLoadError ? "The event database could not be reached." : null);

  // Modals
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [selectedOccurrenceDate, setSelectedOccurrenceDate] = useState<string | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [bookEventOpen, setBookEventOpen] = useState(false);
  const deepLinkHandledRef = useRef(false);

  const closeWalkthrough = useCallback(() => {
    setWalkthroughOpen(false);
    try { window.localStorage.setItem("esports-calendar-tour-v1", "seen"); } catch { /* Storage may be unavailable. */ }
  }, []);

  const selectEvent = useCallback((event: CalendarEvent, occurrenceDate: string | null = null) => {
    trackAnalyticsEvent("event_view", { eventId: event.id, eventName: event.name, category: event.category, game: event.game || null, view: viewMode });
    setSelectedEvent(event);
    setSelectedOccurrenceDate(occurrenceDate);
  }, [viewMode]);

  const closeEvent = useCallback(() => {
    setSelectedEvent(null);
    setSelectedOccurrenceDate(null);
  }, []);

  // ─── ⌘K shortcut ──────────────────────────────────────────────────────────
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setCmdOpen(true); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("event") || validDay(params.get("day"))) return;
    let hasSeenTour = false;
    try { hasSeenTour = window.localStorage.getItem("esports-calendar-tour-v1") === "seen"; } catch { /* Show the tour when storage is unavailable. */ }
    if (hasSeenTour) return;
    const timer = window.setTimeout(() => setWalkthroughOpen(true), 800);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("event");
    if (!eventId) {
      const date = params.get("day");
      if (validDay(date)) {
        if (loadError && !allEvents.length) return;
        setCurrentDate(new Date(date + "T12:00:00"));
        setOpenDay(date);
      }
      deepLinkHandledRef.current = true;
      return;
    }

    const linkedEvent = allEvents.find((event) => event.id === eventId);
    if (!linkedEvent) return;

    const requestedDate = params.get("date");
    const occurrenceDate = validDay(requestedDate) && getEventsForDay(requestedDate, [linkedEvent]).length
      ? requestedDate
      : linkedEvent.startDate;
    const openingDate = new Date(`${occurrenceDate}T12:00:00`);
    if (!Number.isNaN(openingDate.getTime())) setCurrentDate(openingDate);

    setWalkthroughOpen(false);
    trackAnalyticsEvent("event_view", { eventId: linkedEvent.id, eventName: linkedEvent.name, category: linkedEvent.category, game: linkedEvent.game || null, view: "deep_link" });
    setSelectedEvent(linkedEvent);
    setSelectedOccurrenceDate(occurrenceDate);
    deepLinkHandledRef.current = true;
  }, [allEvents, loadError]);

  // ─── Fetch ALL events for grid view ──────────────────
  const fetchEvents = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch("/api/events", {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Event feed returned ${res.status}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) setAllEvents(json.data);
    } catch (err) {
      console.error("Failed to load events:", err);
      setLoadError("The event database could not be reached.");
    }
  }, []);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const refreshTimer = window.setInterval(fetchEvents, 30_000);
    return () => {
      window.clearInterval(refreshTimer);
    };
  }, [fetchEvents]);

  // ─── Derived ──────────────────────────────────────────────────────────────
  const { games, regions } = useMemo(() => {
    const unique = (values: (string | null | undefined)[]) =>
      Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))).sort();
    return { games: unique(allEvents.map((event) => event.game)), regions: unique(allEvents.map((event) => event.region)) };
  }, [allEvents]);

  const filteredEvents = useMemo(() => allEvents.filter((event) => {
    if (filters.categories.length && !filters.categories.includes(event.category)) return false;
    if (filters.regions.length && !filters.regions.includes(event.region?.trim() || "")) return false;
    if (filters.games.length && !filters.games.includes(event.game?.trim() || "")) return false;
    return filters.timing === "all" || getEventTimingStatus(event, now) === filters.timing;
  }), [allEvents, filters, now]);

  const changeView = useCallback((view: ViewMode) => {
    trackAnalyticsEvent("view_change", { view });
    setViewMode(view);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const step = useCallback((direction: 1 | -1) => {
    const move = viewMode === "week" ? addWeeks : viewMode === "year" ? addYears : addMonths;
    setCurrentDate((date) => move(date, direction));
  }, [viewMode]);

  const goToday = useCallback(() => {
    setCurrentDate(new Date());
  }, []);

  const showDay = useCallback((day: string) => {
    setOpenDay(day);
    setCurrentDate(new Date(`${day}T12:00:00`));
  }, []);

  const closeDay = useCallback(() => setOpenDay(null), []);

  const openMonth = useCallback((month: Date) => {
    setCurrentDate(month);
    if (viewMode !== "month") changeView("month");
  }, [changeView, viewMode]);

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="app-shell">
      <Header
        view={viewMode}
        onViewChange={changeView}
        onToday={goToday}
        onSearch={() => setCmdOpen(true)}
        onExport={() => { trackAnalyticsEvent("export_open"); setExportOpen(true); }}
        onBookEvent={() => { trackAnalyticsEvent("submission_open"); setBookEventOpen(true); }}
      />

      <main className="ec-main">
        <h1 className="sr-only">Esports calendar: tournaments, rankings, scrims, awards and broadcasts</h1>
        <CalendarToolbar
          view={viewMode}
          currentDate={currentDate}
          onStep={step}
          onToday={goToday}
          filters={filters}
          onFiltersChange={setFilters}
          games={games}
          regions={regions}
        >
          <TypeList filters={filters} onChange={setFilters} />
        </CalendarToolbar>

        <div data-tour="schedule">
          {loadError ? (
            <div className="ec-empty" role="alert">
              <CircleAlert aria-hidden="true" />
              <h3>The schedule didn’t load</h3>
              <p>{loadError} Check your connection and try again.</p>
              <button type="button" className="ec-button ec-button--primary" onClick={fetchEvents}><RefreshCw aria-hidden="true" />Try again</button>
            </div>
          ) : !filteredEvents.length && activeFilterCount(filters) > 0 ? (
            <div className="ec-empty">
              <SearchX aria-hidden="true" />
              <h3>No events match these filters</h3>
              <button type="button" className="ec-button ec-button--primary" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
            </div>
          ) : viewMode === "year" ? (
            <YearView year={getYear(currentDate)} events={filteredEvents} now={now} onSelectMonth={openMonth} />
          ) : viewMode === "agenda" ? (
            <AgendaView events={filteredEvents} now={now} includePast={filters.timing === "past"} onSelectEvent={selectEvent} />
          ) : viewMode === "week" ? (
            <WeekView currentDate={currentDate} events={filteredEvents} now={now} onSelectEvent={selectEvent} />
          ) : (
            <div className="hm-schedule">
              <MonthView currentDate={currentDate} selectedDay={openDay} events={filteredEvents} now={now} onSelectDay={showDay} onSelectEvent={selectEvent} />
              <div className="hm-side">
                <DayPanel day={dayKey(now)} events={filteredEvents} now={now} onSelectEvent={selectEvent} />
                <NextUp events={filteredEvents} now={now} onSelectEvent={selectEvent} />
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer onWalkthrough={() => { if (viewMode !== "month") changeView("month"); setWalkthroughOpen(true); }} />

      {/* Modals */}
      <DayModal day={openDay} events={filteredEvents} now={now} covered={Boolean(selectedEvent)} onDayChange={showDay} onSelectEvent={selectEvent} onClose={closeDay} />

      <EventModal event={selectedEvent} occurrenceDate={selectedOccurrenceDate} now={now} onClose={closeEvent} />

      <CommandPaletteModal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        events={allEvents}
        onViewChange={changeView}
        now={now}
        onSelectEvent={selectEvent}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        events={allEvents}
        currentMonth={currentDate}
      />

      <WalkthroughModal open={walkthroughOpen} onClose={closeWalkthrough} />

      <BookEventModal
        open={bookEventOpen}
        onClose={() => setBookEventOpen(false)}
        onSuccess={fetchEvents}
      />
    </div>
  );
}

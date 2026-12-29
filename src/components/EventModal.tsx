"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell, BellRing, Gamepad2, Globe2, Loader2, MapPin, Tv, X,
} from "lucide-react";
import { CalendarEvent } from "@/types/event";
import { OrgLogo } from "./OrgLogo";
import { ShareButton } from "./ShareButton";
import { GAME_OPTIONS, getStreamPlatform } from "@/lib/eventCatalog";
import { categoryOf, clock, dateRange, isDaily, liveLabel, liveLabelOn, startsIn } from "@/lib/schedule";
import { getEventTimes, getEventTimezone, getEventTimingStatus, getTimezoneLabel, nextEventStart } from "@/lib/eventTiming";
import { callPushApi, getBrowserSubscription, getPushStatus, subscribeBrowser } from "@/lib/pushClient";

interface EventModalProps { event: CalendarEvent | null; occurrenceDate?: string | null; now: Date; onClose: () => void; }
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const REMINDERS_STORAGE_KEY = "esports_event_reminders";

function readReminders(): string[] {
  try { return JSON.parse(localStorage.getItem(REMINDERS_STORAGE_KEY) || "[]"); } catch { return []; }
}

function rememberReminder(eventId: string, on: boolean) {
  const others = readReminders().filter((id) => id !== eventId);
  try { localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(on ? [...others, eventId] : others)); } catch { /* Storage may be unavailable. */ }
}

const GameMark = ({ logo }: { logo?: string }) => {
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  return logo && !failed ? <img src={logo} alt="" onError={() => setFailed(true)} /> : <Gamepad2 aria-hidden="true" />;
};

export const EventModal: React.FC<EventModalProps> = ({ event, occurrenceDate, now, onClose }) => {
  const [isReminded, setIsReminded] = useState(false);
  const [remindLoading, setRemindLoading] = useState(false);

  const [remindError, setRemindError] = useState<string | null>(null);
  const eventId = event?.id;

  // A reminder clears itself once sent, so the server has the last word on one this browser remembers.
  useEffect(() => {
    setRemindError(null);
    if (!eventId) return;
    const remembered = readReminders().includes(eventId);
    setIsReminded(remembered);
    if (!remembered) return;
    let current = true;
    getBrowserSubscription()
      .then(async (sub) => Boolean(sub) && (await getPushStatus(sub!.endpoint)).eventIds.includes(eventId))
      .then((stillOn) => {
        if (stillOn) return;
        rememberReminder(eventId, false);
        if (current) setIsReminded(false);
      })
      .catch(() => { /* Offline: keep what this browser remembers. */ });
    return () => { current = false; };
  }, [eventId]);

  useEffect(() => {
    if (!event) return;
    const onKey = (keyEvent: KeyboardEvent) => { if (keyEvent.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [event, onClose]);

  const handleToggleReminder = useCallback(async () => {
    if (!eventId || remindLoading) return;
    setRemindLoading(true);
    setRemindError(null);
    try {
      if ("Notification" in window && await Notification.requestPermission() !== "granted") {
        throw new Error("Allow notifications in your browser settings to get a reminder.");
      }
      const next = !isReminded;
      const { endpoint, keys } = await subscribeBrowser();
      await callPushApi("remind-event", { endpoint, keys, eventId, action: next ? "add" : "remove" });
      rememberReminder(eventId, next);
      setIsReminded(next);
    } catch (err) {
      console.error("[Event Reminder] Error toggling reminder:", err);
      setRemindError(err instanceof Error ? err.message : "That didn't save. Please try again.");
    } finally {
      setRemindLoading(false);
    }
  }, [eventId, isReminded, remindLoading]);

  if (!event) return null;
  const { icon: CategoryIcon, label: categoryLabel } = categoryOf(event.category);
  const live = occurrenceDate ? liveLabelOn(event, occurrenceDate, now) : liveLabel(event, now);
  const about = event.description || event.location?.note;
  const links = [
    ...(event.streamLinks || []).map((stream) => {
      const platform = getStreamPlatform(stream.label, stream.url);
      return { url: stream.url, label: `Watch on ${platform.value === "Other" ? "stream" : platform.label}`, icon: Tv };
    }),
    ...(event.location?.websiteUrl ? [{ url: event.location.websiteUrl, label: "Event website", icon: Globe2 }] : []),
    ...(event.location?.discordUrl ? [{ url: event.location.discordUrl, label: "Join the Discord", icon: null }] : []),
  ];
  const status = getEventTimingStatus(event, now);
  const repeats = event.recurrence && !isDaily(event) ? `Every ${event.recurrence.daysOfWeek.map((day) => DAYS[day]).join(", ")}` : event.recurrence ? "Every day" : null;

  const state = live ? <b><i className="ec-live-dot" />{live}</b>
    : status === "past" ? "Ended"
    : event.recurrence ? null : startsIn(event, now);
  const dates = dateRange(event);
  const years = [...new Set([event.startDate.slice(0, 4), event.endDate.slice(0, 4)])].join(" to ");
  const { startTime, endTime } = getEventTimes(event);
  const zone = getTimezoneLabel(getEventTimezone(event), now);
  const gameLogo = GAME_OPTIONS.find((item) => item.value.toLowerCase() === event.game?.trim().toLowerCase())?.logo;

  return (
    <div className="dl-backdrop" onMouseDown={onClose}>
      <section className="dl-dialog ev-dialog" role="dialog" aria-modal="true" aria-labelledby="event-title" onMouseDown={(e) => e.stopPropagation()}>
        <button type="button" className="dl-round ev-close" onClick={onClose} aria-label="Close event details"><X aria-hidden="true" /></button>
        <div className="ev-body">
          <header className="ev-head">
            <OrgLogo orgName={event.orgName} logoUrl={event.orgLogoUrl} size="lg" />
            <div>
              <h2 id="event-title">{event.name}</h2>
              <p><span data-cat={event.category}><CategoryIcon aria-hidden="true" />{categoryLabel}</span> by {event.orgName}</p>
              {event.stage && <p>{event.stage}</p>}
            </div>
          </header>

          <div className="ev-when">
            <p><strong>{dates}{dates !== "Every day" && <span> {years}</span>}</strong>{[repeats !== dates && repeats, state].filter(Boolean).map((note, index) => <small key={index}>{note}</small>)}</p>
            {startTime && <p><strong>{clock(startTime)}</strong><small>{endTime ? `to ${clock(endTime)} ${zone}` : zone}</small></p>}
          </div>

          {(event.game || event.region) && (
            <div className="ev-game">
              {event.game ? <GameMark key={event.id} logo={gameLogo} /> : <MapPin aria-hidden="true" />}
              <p><strong>{event.game || event.region}</strong>{event.game && event.region && <small>{event.region}</small>}</p>
            </div>
          )}

          {about && <p className="ev-about">{about}</p>}

          {links.length > 0 && (
            <div className="ev-links">
              {links.map(({ url, label, icon: Icon }) => (
                <a key={`${label}-${url}`} href={url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {Icon ? <Icon aria-hidden="true" /> : <img src="https://cdn.simpleicons.org/discord/f1f3f7" alt="" />}
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
        {remindError && <p className="ev-error" role="alert">{remindError}</p>}
        <div className="ev-actions">
          {(nextEventStart(event, now) || isReminded) && (
            <button type="button" className={`dl-button ${isReminded ? "" : "dl-button--primary"}`} onClick={handleToggleReminder} disabled={remindLoading} aria-pressed={isReminded}>
              {remindLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : isReminded ? <BellRing aria-hidden="true" /> : <Bell aria-hidden="true" />}
              {isReminded ? "Reminder on" : "Remind me"}
            </button>
          )}
          <ShareButton date={occurrenceDate || event.startDate} eventId={event.id} title={event.name} />
        </div>
      </section>
    </div>
  );
};

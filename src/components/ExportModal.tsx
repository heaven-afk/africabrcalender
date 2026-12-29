"use client";
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useState } from "react";
import { Calendar, Check, ChevronDown, Copy, Download, ExternalLink, X } from "lucide-react";
import { format } from "date-fns";
import { CalendarEvent } from "@/types/event";
import { generateICS, getMonthlyExportEvents } from "@/lib/calendarExport";

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  events: CalendarEvent[];
  currentMonth: Date;
}

type ExportScope = "all" | "month";
type SubscriptionProvider = "google" | "apple" | "outlook";

const CALENDAR_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || "https://esportscalendar.org").replace(/\/$/, "");

const providerMeta: Record<SubscriptionProvider, { name: string; logo: string }> = {
  google: { name: "Google Calendar", logo: "https://cdn.simpleicons.org/googlecalendar/4285F4" },
  apple: { name: "Apple Calendar", logo: "https://cdn.simpleicons.org/apple/f1f3f7" },
  outlook: { name: "Outlook", logo: "/outlook-calendar.svg" },
};

function downloadICS(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose, events, currentMonth }) => {
  const [scope, setScope] = useState<ExportScope>("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<SubscriptionProvider | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const month = format(currentMonth, "yyyy-MM");
  const monthLabel = format(currentMonth, "MMMM yyyy");
  const feedPath = scope === "month"
    ? `/calendar.ics?scope=month&month=${encodeURIComponent(month)}`
    : "/calendar.ics";
  const feedUrl = `${CALENDAR_ORIGIN}${feedPath}`;
  const calendarName = scope === "month" ? `${monthLabel} Esports Calendar` : "Esports Calendar";
  const providerLinks: Record<SubscriptionProvider, string> = {
    google: "https://calendar.google.com/calendar/u/0/r/settings/addbyurl?pli=1",
    apple: feedUrl.replace(/^https?:/, "webcal:"),
    outlook: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent(calendarName)}`,
  };

  const handleDownload = () => {
    setNotice(null);
    const exportEvents = scope === "month" ? getMonthlyExportEvents(events, month) : events;
    downloadICS(
      generateICS(exportEvents, new Date(), calendarName),
      scope === "month" ? `esports-calendar-${month}.ics` : "esports-calendar-full.ics",
    );
    setNotice("Your calendar file has been downloaded.");
  };

  const copyFeed = async () => {
    await copyText(feedUrl);
    setNotice("Calendar link copied.");
  };

  const handleProviderClick = (provider: SubscriptionProvider) => {
    setSelectedProvider((current) => current === provider ? null : provider);
    setNotice(null);
  };

  const providerInstructions: Record<SubscriptionProvider, { copy: React.ReactNode; note: string; action: string }> = {
    google: {
      copy: <>On a computer, copy the calendar link below. Then open Google Calendar’s <b>From URL</b> settings, paste it, and select <b>Add calendar</b>.</>,
      note: "Google does not allow new URL subscriptions in its Android, iPhone or iPad app. Add it once from a computer browser and it will then appear in the mobile app.",
      action: "Open From URL settings",
    },
    apple: {
      copy: <>Copy the calendar link as a backup, then continue to Apple Calendar and confirm that you want to subscribe.</>,
      note: "This creates a live subscription, so later event changes can refresh in Apple Calendar.",
      action: "Continue to Apple Calendar",
    },
    outlook: {
      copy: <>Copy the calendar link as a backup, then continue to Outlook and confirm the calendar name and subscription.</>,
      note: "Outlook controls how often subscribed calendars refresh, so updates may not appear immediately.",
      action: "Continue to Outlook",
    },
  };

  const pickScope = (next: ExportScope) => { setScope(next); setNotice(null); };

  return (
    <div className="dl-backdrop" onMouseDown={onClose}>
      <div className="dl-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="dl-head">
          <div><h2 id="calendar-dialog-title">Add to your calendar</h2><p>Events stay up to date in the app you already use.</p></div>
          <button type="button" onClick={onClose} className="dl-close" aria-label="Close calendar options"><X /></button>
        </header>

        <div className="dl-dialog__body">
          <div className="exp-scope" role="group" aria-label="What to add">
            <button type="button" aria-pressed={scope === "all"} onClick={() => pickScope("all")}>Full schedule</button>
            <button type="button" aria-pressed={scope === "month"} onClick={() => pickScope("month")}>{monthLabel} only</button>
          </div>

          <div className="exp-list">
            {(["google", "apple", "outlook"] as SubscriptionProvider[]).map((provider) => {
              const meta = providerMeta[provider];
              const opened = selectedProvider === provider;
              return (
                <div key={provider} className={opened ? "is-open" : undefined}>
                  <button type="button" onClick={() => handleProviderClick(provider)} aria-expanded={opened} data-analytics-event="calendar_provider_selected" data-analytics-label={provider}>
                    <img src={meta.logo} alt="" /><strong>{meta.name}</strong><ChevronDown aria-hidden="true" />
                  </button>
                  {opened && (
                    <div className="exp-setup">
                      <p>{providerInstructions[provider].copy}</p>
                      <small>{providerInstructions[provider].note}</small>
                      <div>
                        <button type="button" className="dl-button" onClick={copyFeed}><Copy aria-hidden="true" />Copy link</button>
                        <a
                          href={providerLinks[provider]}
                          target={provider === "apple" ? undefined : "_blank"}
                          rel="noopener noreferrer"
                          data-analytics-event="calendar_subscription_open"
                          data-analytics-label={provider}
                          className={`dl-button dl-button--primary ${provider === "google" ? "exp-desktop-only" : ""}`}
                        >{providerInstructions[provider].action}<ExternalLink aria-hidden="true" /></a>
                        {provider === "google" && <span className="exp-touch-only"><Calendar aria-hidden="true" />Use a computer to continue</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            <div>
              <button type="button" onClick={handleDownload} data-analytics-event="calendar_download" data-analytics-label={scope}>
                <Download aria-hidden="true" /><strong>Download a file</strong><small>Won’t update later</small>
              </button>
            </div>
          </div>

          <div className="exp-help">
            <details>
              <summary>How updates work<ChevronDown aria-hidden="true" /></summary>
              <p>When an event’s date, time or details change here, your calendar picks it up by itself. Google, Apple and Outlook decide how often they check, so it can take several hours.</p>
              <p>A downloaded .ics file is a one-time copy and never changes.</p>
              <p>If your calendar doesn’t open, copy the link and paste it into your calendar app’s “Subscribe from URL” option.</p>
            </details>
            <details>
              <summary>How to unsubscribe<ChevronDown aria-hidden="true" /></summary>
              <p><b>Google Calendar</b> Open calendar settings, select this calendar, then choose Remove calendar and Unsubscribe.</p>
              <p><b>Apple Calendar</b> Open Calendars, tap or right-click the subscription, then choose Unsubscribe or Delete.</p>
              <p><b>Outlook</b> Open the calendar’s menu or settings, then choose Remove or Delete calendar.</p>
            </details>
          </div>
          <p className="exp-note" role="status">{notice ? <><Check aria-hidden="true" />{notice}</> : "Subscribing never gives us access to your calendar account."}</p>
        </div>
      </div>
    </div>
  );
};

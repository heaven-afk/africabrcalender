"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CalendarDays, CheckCircle2, Clock3, Loader2, Plus, Repeat2, Send, Trash2, X } from "lucide-react";
import { EventCategory, StreamLink } from "@/types/event";
import { LogoUploadInput } from "./LogoUploadInput";
import { DatePicker } from "./DatePicker";
import { SearchableSelect } from "./SearchableSelect";
import { GAME_OPTIONS, REGION_OPTIONS, STREAM_OPTIONS, TIMEZONE_OPTIONS } from "@/lib/eventCatalog";
import { TimePicker } from "./TimePicker";
import { CATEGORIES } from "@/lib/schedule";
import { trackAnalyticsEvent } from "@/lib/analytics-client";

const STEPS = ["Event", "Schedule", "Organizer", "Details"];
const isLink = (value: string) => !value.trim() || /^https?:\/\/\S+\.\S+$/i.test(value.trim());

interface BookEventModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const BookEventModal: React.FC<BookEventModalProps> = ({ open, onClose, onSuccess }) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<EventCategory>("tournament");
  const [game, setGame] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgLogoUrl, setOrgLogoUrl] = useState("");
  const [orgLogoFile, setOrgLogoFile] = useState<File | null>(null);
  const [submitterEmail, setSubmitterEmail] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [dailyRecurring, setDailyRecurring] = useState(false);
  const [region, setRegion] = useState("");
  const [streamLinks, setStreamLinks] = useState<StreamLink[]>([{ label: "YouTube", url: "" }]);
  const [discordUrl, setDiscordUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const timezoneOptions = useMemo(() => TIMEZONE_OPTIONS.some((item) => item.value === timezone) ? TIMEZONE_OPTIONS : [{ value: timezone, label: timezone, description: "Local timezone", icon: Clock3 }, ...TIMEZONE_OPTIONS], [timezone]);

  const [step, setStep] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const goTo = (next: number) => {
    setError(null);
    setStep(next);
    bodyRef.current?.scrollTo({ top: 0, behavior: "instant" });
  };

  /** Pickers open downwards inside the scrolling form, so bring the whole menu into view. */
  const revealPicker = () => window.requestAnimationFrame(() => {
    const body = bodyRef.current;
    const menu = body?.querySelector(".custom-date__popover, .smart-select__popover, .time-picker__menu");
    if (!body || !menu || getComputedStyle(menu).position === "fixed") return;
    const hidden = menu.getBoundingClientRect().bottom + 12 - body.getBoundingClientRect().bottom;
    if (hidden > 0) body.scrollBy({ top: hidden, behavior: "smooth" });
  });

  /** The first thing still missing, and the step it is on. Steps can be browsed freely until then. */
  const findProblem = (): [number, string] | null => {
    if (!name.trim()) return [0, "Add the event name."];
    if (!dailyRecurring && (!startDate || !endDate)) return [1, "Choose the start and end dates."];
    if (dailyRecurring && !startTime) return [1, "Choose a start time for the daily event."];
    if (!orgName.trim()) return [2, "Add the organization name."];
    if (!/^\S+@\S+\.\S+$/.test(submitterEmail.trim())) return [2, "Add a valid contact email."];
    if (![discordUrl, websiteUrl, ...streamLinks.map((stream) => stream.url)].every(isLink)) return [3, "Links need to start with https://"];
    return null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (step < STEPS.length - 1) return goTo(step + 1);
    const problem = findProblem();
    if (problem) {
      goTo(problem[0]);
      setError(problem[1]);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
          name: name.trim(), category, game: game.trim() || undefined, description: description.trim() || undefined,
          stage: stage.trim() || undefined, orgName: orgName.trim(),
          orgLogoUrl: orgLogoUrl.trim() || undefined,
          submitterEmail: submitterEmail.trim(), startDate: dailyRecurring ? today : startDate, endDate: dailyRecurring ? "2099-12-31" : endDate, startTime: startTime || undefined, endTime: endTime || undefined,
          recurrence: dailyRecurring ? { daysOfWeek: [0,1,2,3,4,5,6], startTime, endTime: endTime || "23:59", timezone, exceptions: [] } : undefined,
          region: region.trim() || undefined,
          streamLinks: streamLinks.filter((stream) => stream.url.trim()),
          location: {
            discordUrl: discordUrl.trim() || undefined,
            websiteUrl: websiteUrl.trim() || undefined,
            timezone,
          },
        };
      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));
      if (orgLogoFile) formData.append("logo", orgLogoFile);
      const response = await fetch("/api/events/book", {
        method: "POST",
        body: formData,
      });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.error || "Event submission failed");
      trackAnalyticsEvent("public_submission", { category, game: game || null, region: region || null });
      setSuccessMsg(json.message || "Your event was submitted and is ready for review.");
      onSuccess?.();
      window.setTimeout(() => { setSuccessMsg(null); setStep(0); onClose(); }, 2500);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const updateStream = (index: number, key: keyof StreamLink, value: string) => {
    setStreamLinks((current) => current.map((stream, streamIndex) => streamIndex === index ? { ...stream, [key]: value } : stream));
  };

  return (
    <div className="dl-backdrop" onMouseDown={onClose}>
      <section className="dl-dialog add-dialog" onMouseDown={(event) => event.stopPropagation()} aria-modal="true" role="dialog" aria-labelledby="booking-title">
        <header className="add-head">
          <h2 id="booking-title">Add an event</h2>
          <button type="button" className="dl-round" onClick={onClose} aria-label="Close add event form"><X aria-hidden="true" /></button>
        </header>

        {successMsg ? (
          <div className="booking-success"><CheckCircle2 aria-hidden="true" /><h3>Event received</h3><p>{successMsg}</p></div>
        ) : (
          <form onSubmit={handleSubmit} className="booking-form" noValidate>
            <nav className="add-steps" aria-label="Steps">
              {STEPS.map((label, index) => <button type="button" key={label} className={index < step ? "is-done" : ""} aria-current={index === step ? "step" : undefined} onClick={() => goTo(index)}>{label}</button>)}
            </nav>

            <div className="booking-form__body" ref={bodyRef} onClick={revealPicker}>
              {error && <div className="booking-error" role="alert"><AlertCircle aria-hidden="true" /><span>{error}</span></div>}

              {step === 0 && <div className="booking-fields">
                <div className="booking-types booking-field--wide" role="group" aria-label="Event type">
                    {CATEGORIES.map(({ id, label, icon: Icon }) => <button type="button" key={id} data-cat={id} aria-pressed={category === id} onClick={() => setCategory(id)}><Icon aria-hidden="true" />{label}</button>)}
                  </div>
                <label className="booking-field booking-field--wide"><span>Event name <b>Required</b></span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Global Championship 2026" /></label>
                <div className="booking-field"><span>Game</span><SearchableSelect value={game} onChange={setGame} items={GAME_OPTIONS} placeholder="Choose a game" searchPlaceholder="Search popular games…" emptyLabel="No game found" /></div>
                <label className="booking-field"><span>Stage or qualifier</span><input value={stage} onChange={(e) => setStage(e.target.value)} placeholder="Grand finals" /></label>
              </div>}

              {step === 1 && <div className="booking-fields">
                <button type="button" className={`booking-recurrence booking-field--wide ${dailyRecurring ? "is-active" : ""}`} onClick={()=>setDailyRecurring(value=>!value)} aria-pressed={dailyRecurring}><span><Repeat2 /></span><span><strong>Runs every day</strong><small>{dailyRecurring ? "No dates needed, just a start time" : "For daily scrims and repeating sessions"}</small></span><i /></button>
                  {!dailyRecurring&&<><div className="booking-field"><span>Start date <b>Required</b></span><DatePicker value={startDate} onChange={setStartDate} icon={CalendarDays} /></div>
                  <div className="booking-field"><span>End date <b>Required</b></span><DatePicker value={endDate} onChange={setEndDate} min={startDate} icon={CalendarDays} /></div></>}
                  <div className="booking-field"><span>Start time {dailyRecurring&&<b>Required</b>}</span><TimePicker value={startTime} onChange={setStartTime} placeholder="Choose start time" /></div>
                  <div className="booking-field"><span>End time <small>Optional</small></span><TimePicker value={endTime} onChange={setEndTime} placeholder="No end time" optional align="right" /></div>
                  <div className="booking-field"><span>Timezone</span><SearchableSelect value={timezone} onChange={setTimezone} items={timezoneOptions} placeholder="Choose a timezone" searchPlaceholder="Search timezones…" emptyLabel="No timezone found" /></div>
                  <div className="booking-field"><span>Region</span><SearchableSelect value={region} onChange={setRegion} items={REGION_OPTIONS} placeholder="Choose a region" searchPlaceholder="Search regions…" emptyLabel="No region found" align="right" /></div>
              </div>}

              {step === 2 && <div className="booking-fields">
                <label className="booking-field"><span>Organization <b>Required</b></span><input required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Organization name" /></label>
                <label className="booking-field"><span>Contact email <b>Required</b></span><input type="email" required value={submitterEmail} onChange={(e) => setSubmitterEmail(e.target.value)} placeholder="organizer@example.com" /></label>
                <div className="booking-field booking-field--wide"><LogoUploadInput label="Organization logo" value={orgLogoUrl} onChange={setOrgLogoUrl} pendingFile={orgLogoFile} onPendingFileChange={setOrgLogoFile} /></div>
              </div>}

              {step === 3 && <div className="booking-fields">
                <label className="booking-field booking-field--wide booking-field--textarea"><span>Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} placeholder="Tell players what the event is about, who can enter, and what makes it worth following." /><small className="booking-field__count">{description.length}/2000</small></label>
                <label className="booking-field"><span>Discord invite</span><input type="url" value={discordUrl} onChange={(e) => setDiscordUrl(e.target.value)} placeholder="https://discord.gg/…" /></label>
                  <label className="booking-field"><span>Event website</span><input type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://…" /></label>
                  <div className="booking-streams booking-field--wide">
                    <div className="booking-streams__head"><span>Stream links</span><button type="button" onClick={() => setStreamLinks((current) => [...current, { label: "YouTube", url: "" }])}><Plus />Add stream</button></div>
                    {streamLinks.map((stream, index) => <div className="booking-stream" key={index}>
                      <SearchableSelect value={stream.label || ""} onChange={(value) => updateStream(index, "label", value)} items={STREAM_OPTIONS} placeholder="Platform" searchPlaceholder="Search platforms…" />
                      <input type="url" value={stream.url} onChange={(e) => updateStream(index, "url", e.target.value)} placeholder="Paste the full stream URL" />
                      {streamLinks.length > 1 && <button type="button" onClick={() => setStreamLinks((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="Remove stream"><Trash2 /></button>}
                    </div>)}
                  </div>
              </div>}
            </div>

            <footer className="add-foot">
              {step > 0 && <button type="button" className="dl-button" onClick={() => goTo(step - 1)}>Back</button>}
              {step < STEPS.length - 1
                ? <button key="next" type="submit" className="dl-button dl-button--primary">Continue</button>
                : <button key="send" type="submit" className="dl-button dl-button--primary" disabled={submitting}>{submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}Submit for review</button>}
            </footer>
          </form>
        )}
      </section>
    </div>
  );
};

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell, BellOff, BellRing, Check, ChevronDown, Loader2, X,
  Trophy, Crosshair, Medal, Award, Mic2, AlertCircle, Share,
} from "lucide-react";
import { EventCategory } from "@/types/event";
import { callPushApi, getBrowserSubscription, getPushStatus, subscribeBrowser } from "@/lib/pushClient";

type PermissionState = "default" | "granted" | "denied";
type SubState = "idle" | "subscribed" | "denied" | "loading";

const CATEGORY_OPTIONS: { id: EventCategory; label: string; icon: React.ElementType }[] = [
  { id: "tournament", label: "Tournaments", icon: Trophy },
  { id: "scrim",      label: "Scrims",       icon: Crosshair },
  { id: "ranking",    label: "Rankings",     icon: Medal },
  { id: "award",      label: "Awards",       icon: Award },
  { id: "podcast",    label: "Talks",        icon: Mic2 },
];

interface NotificationBellProps {
  /** Pass true when rendered inside the /admin route */
  isAdmin?: boolean;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ isAdmin = false }) => {
  const [state, setState] = useState<SubState>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [allEvents, setAllEvents] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);
  const endpointRef = useRef<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Detect platform and subscription status on mount
  useEffect(() => {
    setMounted(true);
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);

    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as any).standalone);
    if (isIos && !isStandalone) {
      setIsIosSafari(true);
    }

    if (!("Notification" in window)) return;

    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }

    getBrowserSubscription().then(async (sub) => {
      if (!sub) return;
      endpointRef.current = sub.endpoint;
      const status = await getPushStatus(sub.endpoint);
      if (isAdmin ? !status.isAdmin : !status.subscribed || (status.remindersOnly && !status.isAdmin)) return;
      setCategories(status.categories as EventCategory[]);
      setAllEvents(status.categories.length === 0);
      setState("subscribed");
    }).catch((err) => console.error("[Push] Status error:", err));

    return () => window.removeEventListener("resize", checkMobile);
  }, [isAdmin]);

  // Close panel on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const close = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest?.(".notif-panel") ||
        target?.closest?.(".notif-bell") ||
        target?.closest?.(".notif-backdrop")
      ) {
        return;
      }
      setSettingsOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [settingsOpen]);

  // Close panel on Escape
  useEffect(() => {
    if (!settingsOpen) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setSettingsOpen(false); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [settingsOpen]);

  const register = useCallback(async () => {
    setErrorMsg(null);
    setState("loading");

    try {
      if (typeof window === "undefined" || !("Notification" in window)) {
        throw new Error("Notifications are not supported in this browser.");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        return;
      }

      const { endpoint, keys } = await subscribeBrowser();
      endpointRef.current = endpoint;
      await callPushApi("subscribe", { endpoint, keys, categories: [], isAdmin });

      setState("subscribed");
    } catch (err: any) {
      console.error("[Push] Subscribe error:", err);
      setErrorMsg(err.message || "Failed to enable notifications. Please try again.");
      setState("idle");
    }
  }, [isAdmin]);

  const unsubscribe = useCallback(async () => {
    if (!endpointRef.current) return;

    try {
      await callPushApi("unsubscribe", { endpoint: endpointRef.current });
      await (await getBrowserSubscription())?.unsubscribe();

      endpointRef.current = null;
      setState("idle");
      setCategories([]);
      setAllEvents(true);
    } catch (err) {
      console.error("[Push] Unsubscribe error:", err);
      setErrorMsg("Notifications are still on. Please try again.");
    }
  }, []);

  const savePreferences = useCallback(async () => {
    if (!endpointRef.current) return;
    setSaving(true);
    setErrorMsg(null);

    const selectedCategories = allEvents ? [] : categories;

    try {
      await callPushApi("subscribe", { endpoint: endpointRef.current, categories: selectedCategories }, "PATCH");
      setSavedTick(true);
      setTimeout(() => { setSavedTick(false); setSettingsOpen(false); }, 1000);
    } catch (err) {
      console.error("[Push] Preferences save error:", err);
      setErrorMsg("Your choices weren't saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [allEvents, categories]);

  const toggleCategory = (id: EventCategory) => {
    setCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const BellIcon = state === "subscribed" ? BellRing : state === "denied" ? BellOff : Bell;

  const panelContent = (
    <>
      <header className="notif-panel__header">
        <span>{isAdmin ? "Admin alerts" : "Notifications"}</span>
        <button onClick={() => setSettingsOpen(false)} aria-label="Close notification settings"><X /></button>
      </header>

      <div className="notif-panel__body">
        {/* iOS Safari Prompt when not PWA */}
        {isIosSafari && state !== "subscribed" ? (
          <div className="notif-panel__prompt">
            <p className="notif-panel__prompt-title">
              Install app for notifications
            </p>
            <p className="notif-panel__prompt-sub">
              Apple requires adding this app to your Home Screen before notifications can be enabled:
            </p>
            <div className="notif-panel__ios-steps">
              <div className="notif-panel__ios-step">
                <span className="notif-panel__ios-step-num">1</span>
                <span>Tap the <strong>Share</strong> button <Share className="inline w-3.5 h-3.5 mx-1" aria-hidden="true" /> in Safari</span>
              </div>
              <div className="notif-panel__ios-step">
                <span className="notif-panel__ios-step-num">2</span>
                <span>Tap <strong>Add to Home Screen</strong></span>
              </div>
              <div className="notif-panel__ios-step">
                <span className="notif-panel__ios-step-num">3</span>
                <span>Open from Home Screen to turn on notifications</span>
              </div>
            </div>
          </div>
        ) : state === "denied" ? (
          /* Blocked notifications state */
          <div className="notif-panel__alert">
            <BellOff aria-hidden="true" />
            <div>
              <strong>Notifications are blocked</strong>
              <p>Your browser is blocking notifications for this site. Click the padlock or site settings icon in your address bar and set Notifications to <strong>Allow</strong>.</p>
            </div>
          </div>
        ) : state !== "subscribed" ? (
          /* Onboarding state — prompt to enable */
          <div className="notif-panel__prompt">
            <p className="notif-panel__prompt-title">
              {isAdmin ? "Turn on review alerts" : "Never miss an esports event"}
            </p>
            <p className="notif-panel__prompt-sub">
              {isAdmin
                ? "Get real-time push alerts whenever an organizer submits an event for review."
                : "Receive push notifications for tournament schedules, match times, and live games."}
            </p>
            {errorMsg && (
              <p className="notif-panel__error" role="alert">{errorMsg}</p>
            )}
            <button
              type="button"
              className="notif-panel__enable-btn"
              onClick={register}
              disabled={state === "loading"}
            >
              {state === "loading" ? <Loader2 className="animate-spin" /> : <Bell />}
              <span>{state === "loading" ? "Enabling…" : "Enable notifications"}</span>
            </button>
          </div>
        ) : (
          /* Subscribed state — category preferences */
          <>
            {isAdmin ? (
              <p className="notif-panel__hint">
                You will receive alerts whenever new events are submitted for review.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  className={`notif-master-toggle ${allEvents ? "is-active" : ""}`}
                  onClick={() => {
                    setAllEvents((prev) => {
                      const next = !prev;
                      if (next) setCategories([]);
                      return next;
                    });
                  }}
                  role="switch"
                  aria-checked={allEvents}
                >
                  <span className="notif-master-toggle__info"><strong>All events</strong><small>{allEvents ? "Turn off to choose types" : "Choose what you hear about"}</small></span>
                  <i className={`notif-switch ${allEvents ? "is-on" : ""}`} />
                </button>

                {!allEvents && (
                  <div className="notif-categories">
                    {CATEGORY_OPTIONS.map(({ id, label, icon: Icon }) => {
                      const active = categories.includes(id);
                      return (
                        <button type="button" key={id} data-cat={id} className="notif-cat-row" onClick={() => toggleCategory(id)} role="switch" aria-checked={active}>
                          <Icon aria-hidden="true" /><span>{label}</span><i className={`notif-switch ${active ? "is-on" : ""}`} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {state === "subscribed" && (
        <footer className="notif-panel__footer">
          <button className="notif-panel__unsub" onClick={unsubscribe}>
            <BellOff aria-hidden="true" />Turn off
          </button>
          {!isAdmin && (
            <button
              className="notif-panel__save"
              onClick={savePreferences}
              disabled={saving || (!allEvents && categories.length === 0)}
            >
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : savedTick ? <Check aria-hidden="true" /> : null}
              {savedTick ? "Saved" : "Save"}
            </button>
          )}
        </footer>
      )}
    </>
  );

  return (
    <div className="notif-bell" ref={panelRef}>
      <button
        type="button"
        className={`icon-action notif-bell__trigger${state === "subscribed" ? " is-active" : ""}${state === "denied" ? " is-denied" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setSettingsOpen((v) => !v);
        }}
        aria-label={
          state === "subscribed" ? "Notification settings" :
          state === "denied"     ? "Notifications blocked in browser settings" :
          state === "loading"    ? "Enabling notifications…" :
          "Enable notifications"
        }
        title={
          state === "subscribed" ? "Notification settings" :
          state === "denied"     ? "Notifications are blocked. Open for help" :
          "Enable notifications"
        }
      >
        {state === "loading" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <BellIcon aria-hidden="true" />}
      </button>

      {settingsOpen && (
        isMobile && mounted ? (
          createPortal(
            <div className="notif-backdrop animate-fadeIn" onClick={() => setSettingsOpen(false)}>
              <div
                className="notif-panel notif-panel--mobile"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label="Notification settings"
              >
                {panelContent}
              </div>
            </div>,
            document.body
          )
        ) : (
          <div className="notif-panel animate-fadeIn" role="dialog" aria-label="Notification settings">
            {panelContent}
          </div>
        )
      )}
    </div>
  );
};

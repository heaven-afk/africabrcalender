"use client";

import React, { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";

interface WalkthroughModalProps {
  open: boolean;
  onClose: () => void;
}

/** Each step points at the first of its targets that is on screen. */
const STEPS = [
  {
    targets: ['[data-tour="views"]'],
    title: "Pick your view",
    body: "See the schedule by month, week or year, or as one running agenda. Your filters stay on when you switch.",
  },
  {
    targets: ['[data-tour="search"]'],
    title: "Find any event",
    body: "Search by event, organizer or game. On a computer, Ctrl K or ⌘K opens it too.",
  },
  {
    targets: ['[data-tour="filters"]'],
    title: "Follow what you play",
    body: "Choose the event types, games and regions you care about, and every view updates to match.",
  },
  {
    targets: [".hm-day.is-today:not(.is-outside)", ".hm-day:not(.is-outside)", '[data-tour="schedule"]'],
    title: "Open a day or an event",
    body: "Each logo is an event, and the dot on it shows its type. Pick a day to see everything on it, or an event for its details.",
  },
  {
    targets: ['[data-tour="export"]'],
    title: "Add it to your calendar",
    body: "Send the schedule to Google, Apple or Outlook Calendar, and new events will show up there too.",
  },
];

const GAP = 14;
const CARD_ROOM = 240;

type SpotlightRect = { top: number; left: number; width: number; height: number };

export const WalkthroughModal: React.FC<WalkthroughModalProps> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const getVisibleTarget = useCallback(() => {
    for (const selector of current.targets) {
      const match = Array.from(document.querySelectorAll<HTMLElement>(selector)).find((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && window.getComputedStyle(element).visibility !== "hidden";
      });
      if (match) return match;
    }
    return null;
  }, [current.targets]);

  const measureTarget = useCallback(() => {
    const target = getVisibleTarget();
    if (!target) { setSpotlight(null); return; }
    const rect = target.getBoundingClientRect();
    const pad = window.innerWidth <= 760 ? 5 : 7;
    const top = Math.max(6, rect.top - pad);
    const left = Math.max(6, rect.left - pad);
    setSpotlight({
      top,
      left,
      width: Math.min(window.innerWidth - 6, rect.right + pad) - left,
      height: Math.min(window.innerHeight - 6, rect.bottom + pad) - top,
    });
  }, [getVisibleTarget]);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const target = getVisibleTarget();
    if (target) {
      const rect = target.getBoundingClientRect();
      const obscured = rect.top < 8 || rect.bottom > window.innerHeight - 230;
      const pinned = target.closest(".hm-tabs, .hm-header");
      if (obscured && !pinned) target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    measureTarget();
    const settle = window.setTimeout(measureTarget, 380);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [getVisibleTarget, measureTarget, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") setStep((value) => Math.min(STEPS.length - 1, value + 1));
      if (event.key === "ArrowLeft") setStep((value) => Math.max(0, value - 1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  // Below the target where there is room, otherwise above it. Phones keep the card at the bottom unless it would cover the target.
  const cardStyle: React.CSSProperties = {};
  if (spotlight) {
    const end = spotlight.top + spotlight.height;
    const above = Math.max(12, window.innerHeight - spotlight.top + GAP);
    if (window.innerWidth <= 760) {
      if (end > window.innerHeight - CARD_ROOM && spotlight.top > CARD_ROOM) cardStyle.bottom = above;
    } else {
      cardStyle.left = Math.min(Math.max(16, spotlight.left), window.innerWidth - 376);
      if (end + GAP + CARD_ROOM < window.innerHeight) cardStyle.top = end + GAP;
      else cardStyle.bottom = spotlight.top > CARD_ROOM ? above : 24;
    }
  }

  return (
    <div className="product-tour" role="dialog" aria-modal="true" aria-label="Calendar walkthrough">
      <button className="product-tour__dismiss-area" onClick={onClose} aria-label="Close walkthrough" />

      {spotlight && (
        <div
          className="product-tour__spotlight"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
            borderRadius: spotlight.height < 80 ? 999 : 26,
          }}
          aria-hidden="true"
        />
      )}

      <section className="product-tour__card" style={cardStyle}>
        <button type="button" className="dl-round" onClick={onClose} aria-label="Close walkthrough"><X aria-hidden="true" /></button>
        <div aria-live="polite">
          <h2>{current.title}</h2>
          <p>{current.body}</p>
        </div>

        <footer className="product-tour__footer">
          <div className="product-tour__progress" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((item, index) => (
              <button
                type="button" key={item.title}
                className={index === step ? "is-active" : index < step ? "is-complete" : ""}
                onClick={() => setStep(index)}
                aria-label={`Go to step ${index + 1}`}
              />
            ))}
          </div>
          {step > 0 && <button type="button" className="dl-button" onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="dl-button dl-button--primary" autoFocus onClick={() => isLast ? onClose() : setStep(step + 1)}>{isLast ? "Done" : "Next"}</button>
        </footer>
      </section>
    </div>
  );
};

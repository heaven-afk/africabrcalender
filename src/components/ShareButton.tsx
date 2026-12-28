"use client";

import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { shareQuery } from "@/lib/utils";

type Props = { date: string; eventId?: string; title: string };

export function ShareButton({ date, eventId, title }: Props) {
  const [copied, setCopied] = useState(false);
  const label = eventId ? "Share event" : "Share full day schedule";
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const url = window.location.origin + "/?" + shareQuery(date, eventId);
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <button type="button" className="calendar-share" title={label} onClick={share}
      aria-label={copied ? "Link copied" : label} aria-live="polite">
      {copied ? <Check /> : <Share2 />}
      {copied ? "Copied" : "Share"}
    </button>
  );
}

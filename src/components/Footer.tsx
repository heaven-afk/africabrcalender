import React from "react";
import { Compass } from "lucide-react";

const CREDITS = [
  { label: "Schedule by", people: [{ name: "Fabrizo Mayowa", href: "https://discord.gg/T99kuZzUF" }] },
  { label: "Built by", people: [{ name: "Heaven", href: "https://getbio.space/heaven" }, { name: "Oladimeji", href: "https://uxdimeji.com" }] },
  { label: "From the makers of", people: [{ name: "TourneyOS", href: "https://tourneyos.online" }] },
];

export const Footer: React.FC<{ onWalkthrough: () => void }> = ({ onWalkthrough }) => (
  <footer className="hm-footer">
    <div className="hm-footer__inner">
      <div>
        <p>New here?</p>
        <button type="button" onClick={onWalkthrough}><Compass aria-hidden="true" />Take the tour</button>
      </div>
      {CREDITS.map(({ label, people }) => (
        <div key={label}>
          <p>{label}</p>
          {people.map(({ name, href }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}
        </div>
      ))}
      <small>© {new Date().getFullYear()} Esports Calendar</small>
    </div>
  </footer>
);

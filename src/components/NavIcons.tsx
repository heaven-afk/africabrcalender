import React from "react";

export interface NavIconProps {
  /** Solid version, for the view that is open. */
  active?: boolean;
}

const Glyph: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

/** The page the calendar icons share. Marks on a solid page are cut out in the colour behind it (--nav-cut). */
const Page: React.FC<NavIconProps> = ({ active }) => (
  <>
    <rect x="3.5" y="5" width="17" height="15.75" rx="4.25" fill={active ? "currentColor" : "none"} />
    <path d="M8.25 2.9v3.6M15.75 2.9v3.6" />
  </>
);
const cut = (active?: boolean) => active ? "var(--nav-cut)" : "currentColor";

/** A page with one day marked. */
export const MonthIcon: React.FC<NavIconProps> = ({ active }) => (
  <Glyph><Page active={active} /><path d={active ? "M6.75 10.1h10.5" : "M3.5 10.1h17"} stroke={cut(active)} /><rect x="13" y="13.2" width="4" height="4" rx="1.3" fill={cut(active)} stroke="none" /></Glyph>
);

/** A page with one row marked. */
export const WeekIcon: React.FC<NavIconProps> = ({ active }) => (
  <Glyph><Page active={active} /><rect x="6.75" y="11.1" width="10.5" height="4.4" rx="1.6" fill={cut(active)} stroke="none" /></Glyph>
);

/** Two events: logo, name, detail. */
export const AgendaIcon: React.FC<NavIconProps> = ({ active }) => (
  <Glyph>
    {[4, 13.75].map((y) => (
      <React.Fragment key={y}>
        <rect x="3.5" y={y} width="6.25" height="6.25" rx="2" fill={active ? "currentColor" : "none"} />
        <path d={`M13.5 ${y + 1.4}h7M13.5 ${y + 4.9}h4`} />
      </React.Fragment>
    ))}
  </Glyph>
);

/** Twelve months. */
export const YearIcon: React.FC<NavIconProps> = ({ active }) => {
  const size = active ? 4.2 : 3.4;
  return (
    <Glyph>
      {[6.5, 12, 17.5].flatMap((y) => [3.9, 9.3, 14.7, 20.1].map((x) => (
        <rect key={`${x}-${y}`} x={x - size / 2} y={y - size / 2} width={size} height={size} rx={size * .32} fill="currentColor" stroke="none" />
      )))}
    </Glyph>
  );
};

/** A plain plus, for the button that stands out from the views. */
export const AddIcon: React.FC = () => (
  <Glyph><path d="M12 4.75v14.5M4.75 12h14.5" /></Glyph>
);

import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getPreview, shorten } from "@/lib/calendarPreview";

function CalendarPanel({ date }: { date: string }) {
  const value = new Date(date + "T12:00:00Z");
  const day = value.getUTCDate();
  const month = value.toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const year = value.getUTCFullYear();
  const first = new Date(Date.UTC(year, value.getUTCMonth(), 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, value.getUTCMonth() + 1, 0)).getUTCDate();
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 388, height: 630,
      backgroundImage: "linear-gradient(155deg, #508cff, #2044da)", paddingTop: 42 }}>
      <div style={{ fontSize: 34, fontWeight: 700 }}>{month + " " + year}</div>
      <div style={{ fontSize: 180, lineHeight: 1.08, letterSpacing: -8, fontWeight: 700 }}>{date.slice(-2)}</div>
      <div style={{ fontSize: 25, textTransform: "uppercase", letterSpacing: 5 }}>
        {value.toLocaleString("en-US", { weekday: "long", timeZone: "UTC" })}
      </div>
      <div style={{ display: "flex", width: 308, flexWrap: "wrap", marginTop: 34, borderTop: "1px solid #799fff", paddingTop: 17 }}>
        {Array.from({ length: 7 + offset + days }, (_, i) => {
          const n = i - 6 - offset;
          return <div key={i} style={{ display: "flex", width: 44, height: 36, justifyContent: "center", alignItems: "center",
            borderRadius: 10, fontSize: 20, fontWeight: 700, backgroundColor: n === day ? "white" : "transparent",
            color: n === day ? "#2449df" : i < 7 ? "#bcd2ff" : "white" }}>
            {i < 7 ? "MTWTFSS"[i] : n > 0 ? String(n) : ""}
          </div>;
        })}
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const preview = await getPreview(new URL(request.url).searchParams);
  if (!preview) return new Response(null, { status: 404 });
  const { date, label, items } = preview;
  const single = preview.kind === "event";
  const logo = await readFile(join(process.cwd(), "public", "favicon.png"));
  const rows = items.slice(0, 3);
  const zones = new Set(rows.map(event => event.recurrence?.timezone || event.location?.timezone));
  const commonZone = rows.length > 1 && zones.size === 1 ? [...zones][0] : null;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#090b10", color: "white" }}>
      <CalendarPanel date={date} />
      <div style={{ display: "flex", flexDirection: "column", width: 812, padding: "36px 50px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 32, fontWeight: 700, letterSpacing: -1 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img width={72} height={72} src={"data:image/png;base64," + logo.toString("base64")} style={{ marginLeft: -16, marginRight: 2, borderRadius: 20 }} alt="" />
          Esports Calendar
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1 }}>
          <div style={{ display: "flex", color: "#87adff", fontSize: 22, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", marginBottom: 18 }}>
            {single ? label : "Day schedule  /  " + label + (commonZone ? "  /  " + commonZone : "")}
          </div>
          {!rows.length && <div style={{ fontSize: 46 }}>No events scheduled</div>}
          {rows.map(event => {
            const time = event.startTime || event.recurrence?.startTime;
            const zone = event.recurrence?.timezone || event.location?.timezone;
            const context = [event.game, event.orgName].filter(Boolean).join(" · ");
            const large = rows.length === 1;
            return (
              <div key={event.id} style={{ display: "flex", flexDirection: "column", borderTop: "1px solid #303744", padding: "14px 0" }}>
                <div style={{ display: "flex", alignItems: "center" }}>
                  {!large && <div style={{ display: "flex", width: 131, fontSize: 29, color: "#8fb3ff", fontWeight: 700 }}>{time || "All day"}</div>}
                  <div style={{ display: "flex", width: large ? 712 : 581, fontWeight: 700, lineHeight: 1.1, letterSpacing: large ? -2 : -0.6,
                    fontSize: large ? (event.name.length > 28 ? 46 : 66) : 33, overflow: "hidden", height: large ? "auto" : 40 }}>
                    {shorten(event.name, large ? 52 : 29)}
                  </div>
                </div>
                <div style={{ display: "flex", fontSize: large ? 28 : 21, color: "#b3bdd0", marginTop: 7 }}>
                  {shorten([!large && !commonZone && time && zone, context].filter(Boolean).join(" · "), large ? 45 : 57)}
                </div>
                {large && <div style={{ display: "flex", fontSize: 33, color: "#8fb3ff", fontWeight: 700, marginTop: 28 }}>
                  {time ? [time, zone].filter(Boolean).join("  ·  ") : "All day"}
                </div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", color: "#aeb8cb", fontSize: 23, borderTop: "1px solid #303744", paddingTop: 19 }}>
          <span>esportscalendar.org</span>
          <span style={{ color: "#87adff" }}>{items.length > 3 ? "+" + (items.length - 3) + " more" : single ? "Event details →" : "Full schedule →"}</span>
        </div>
      </div>
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
  );
}

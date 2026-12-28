import CalendarApp from "@/components/CalendarApp";
import type { Metadata } from "next";
import { getInitialEvents, getPreview } from "@/lib/calendarPreview";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const search = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["event", "date", "day"]) {
    const value = search[key];
    if (value) params.set(key, Array.isArray(value) ? value[0] : value);
  }
  const preview = await getPreview(params).catch(() => null);
  if (!preview) return {};
  const { title, description, query } = preview;
  const url = "/?" + query;
  const images = [{ url: "/share-image?" + query, width: 1200, height: 630, alt: title }];
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, url, images, type: "website", siteName: "Esports Calendar" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function HomePage() {
  let events: Awaited<ReturnType<typeof getInitialEvents>> = [];
  let initialLoadError = false;

  try {
    events = await getInitialEvents();
  } catch (error) {
    console.error("Failed to prepare the event calendar:", error);
    initialLoadError = true;
  }

  return <CalendarApp initialEvents={events} initialLoadError={initialLoadError} />;
}

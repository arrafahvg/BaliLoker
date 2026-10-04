import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/repositories/events";
import { stripHtml } from "@/lib/events/format";
import EventDetailView from "@/components/events/event-detail-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";
import { translations } from "@/lib/i18n/translations";
import type { Lang } from "@/types";

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const lang: Lang = (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: lang === "en" ? "Event Not Found" : "Acara Tidak Ditemukan",
      robots: { index: false, follow: false },
    };
  }

  // Document title relies on the root layout template ("%s · BaliKerja") so the
  // brand is not repeated; social cards get the branded variant explicitly.
  const title = `${event.title} — ${event.organizer}`;
  const socialTitle = `${title} | ${SITE_NAME}`;
  const description =
    event.summary?.trim() ||
    stripHtml(event.content, 200) ||
    (lang === "en"
      ? `Join ${event.title} organised by ${event.organizer} in ${event.location} on ${event.event_date}.`
      : `Ikuti ${event.title} yang diselenggarakan oleh ${event.organizer} di ${event.location} pada ${event.event_date}.`);

  const images = event.poster_url ? [event.poster_url] : [];

  return {
    title,
    description,
    alternates: { canonical: `/events/${event.slug}` },
    openGraph: {
      title: socialTitle,
      description,
      type: "article",
      locale: lang === "en" ? "en_US" : "id_ID",
      siteName: SITE_NAME,
      url: absoluteUrl(`/events/${event.slug}`),
      images,
    },
    twitter: {
      card: event.poster_url ? "summary_large_image" : "summary",
      title: socialTitle,
      description,
      images,
    },
  };
}

export default async function SingleEventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const lang: Lang = (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
  const event = await getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const eventJsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.summary || stripHtml(event.content, 200),
    startDate: event.event_date,
    // Multi-day events (migration 028). `endDate` is only emitted when it is
    // strictly later than `startDate`, so Google never sees a zero-length event.
    ...(event.end_date && event.end_date !== event.event_date
      ? { endDate: event.end_date }
      : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: event.location.toLowerCase().includes("online")
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: event.location,
      address: {
        "@type": "PostalAddress",
        streetAddress: event.location_address || event.location,
        addressLocality: "Bali",
        addressRegion: "Bali",
        addressCountry: "ID",
      },
    },
    organizer: {
      "@type": "Organization",
      name: event.organizer,
    },
    ...(event.poster_url ? { image: [event.poster_url] } : {}),
    offers: {
      "@type": "Offer",
      price: event.price_type === "free" ? "0" : String(event.price_amount),
      priceCurrency: "IDR",
      availability: "https://schema.org/InStock",
      url: event.registration_url || absoluteUrl(`/events/${event.slug}`),
    },
  };

  const breadcrumbsJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: translations[lang].nav_home,
        item: siteUrl(),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: translations[lang].nav_events,
        item: absoluteUrl("/events"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: event.title,
        item: absoluteUrl(`/events/${event.slug}`),
      },
    ],
  };

  return (
    <>
      <EventDetailView event={event} />
      <JsonLd data={[eventJsonLd, breadcrumbsJsonLd]} />
    </>
  );
}

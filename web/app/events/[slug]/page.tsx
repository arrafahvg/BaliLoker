import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/repositories/events";
import { stripHtml } from "@/lib/events/format";
import EventDetailView from "@/components/events/event-detail-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: `Acara Tidak Ditemukan | ${SITE_NAME}`,
      robots: { index: false, follow: false },
    };
  }

  const title = `${event.title} — ${event.organizer} | ${SITE_NAME}`;
  const description =
    event.summary?.trim() ||
    stripHtml(event.content, 200) ||
    `Ikuti ${event.title} yang diselenggarakan oleh ${event.organizer} di ${event.location} pada ${event.event_date}.`;

  const images = event.poster_url ? [event.poster_url] : [];

  return {
    title,
    description,
    alternates: { canonical: `/events/${event.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      locale: "id_ID",
      siteName: SITE_NAME,
      url: absoluteUrl(`/events/${event.slug}`),
      images,
    },
    twitter: {
      card: event.poster_url ? "summary_large_image" : "summary",
      title,
      description,
      images,
    },
  };
}

export default async function SingleEventPage({ params }: EventPageProps) {
  const { slug } = await params;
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
        name: "Beranda",
        item: siteUrl(),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Acara",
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

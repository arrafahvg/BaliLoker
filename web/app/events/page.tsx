import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Calendar, ChevronRight, Sparkles, MessageCircle, Mail, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import EventCard from "@/components/events/event-card";
import FreeEventCta from "@/components/events/free-event-cta";
import JsonLd from "@/components/seo/jsonld";
import { getPublishedEvents } from "@/lib/repositories/events";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";
import { translations } from "@/lib/i18n/translations";
import type { Lang } from "@/types";

/** The /events page is server-rendered per language cookie (same pattern as /cv). */
async function getLang(): Promise<Lang> {
  return (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const dict = translations[lang] ?? translations.id;
  return {
    // No hard-coded site name here: the root layout's title template appends
    // " · BaliKerja" (same convention as /jobs), so adding it again would
    // render the brand twice.
    title: dict["events_meta_title"],
    description: dict["events_meta_desc"],
    alternates: { canonical: "/events" },
    openGraph: {
      title: `${dict["events_meta_title"]} | ${SITE_NAME}`,
      description: dict["events_meta_desc"],
      type: "website",
      locale: lang === "en" ? "en_US" : "id_ID",
      siteName: SITE_NAME,
      url: absoluteUrl("/events"),
    },
    twitter: {
      card: "summary_large_image",
      title: `${dict["events_meta_title"]} | ${SITE_NAME}`,
      description: dict["events_meta_desc"],
    },
  };
}

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const lang = await getLang();
  const dict = translations[lang] ?? translations.id;
  const { upcoming, past } = await getPublishedEvents();
  const hasEvents = upcoming.length > 0 || past.length > 0;

  const breadcrumbsJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: dict["nav_home"],
        item: siteUrl(),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: dict["nav_events"],
        item: absoluteUrl("/events"),
      },
    ],
  };

  const waUrl =
    "https://wa.me/628996461000?text=" + encodeURIComponent(dict["cta_wa_msg"]);
  const mailUrl =
    "mailto:admin@bali-kerja.com?subject=" +
    encodeURIComponent(dict["cta_mail_subject"]) +
    "&body=" +
    encodeURIComponent(dict["cta_mail_body"]);

  return (
    <div className="container-page py-8 sm:py-12 space-y-10">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground transition-colors">
          {dict["nav_home"]}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground font-medium">{dict["event_detail_breadcrumb"]}</span>
      </nav>

      {/* Page Header */}
      <div className="space-y-3 max-w-3xl">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <Calendar className="h-3.5 w-3.5" />
          {dict["events_badge"]}
        </div>
        <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          {dict["events_h1"]}
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          {dict["events_sub"]}
        </p>
      </div>

      {/* Empty State when 0 events exist */}
      {!hasEvents && (
        <div className="rounded-3xl border border-border bg-card p-8 sm:p-12 text-center shadow-sm space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Calendar className="h-8 w-8" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
              {dict["events_empty_title"]}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {dict["events_empty_sub"]}
            </p>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 max-w-lg mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-wider">
              <Sparkles className="h-4 w-4" />
              {dict["events_free_label"]}
            </div>
            <p className="text-xs sm:text-sm text-foreground">
              {dict["events_free_sub"]}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Button
                asChild
                className="w-full sm:w-auto bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold gap-2"
              >
                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp: +62 899-6461-000
                </a>
              </Button>
              <Button asChild variant="outline" className="w-full sm:w-auto gap-2">
                <a href={mailUrl}>
                  <Mail className="h-4 w-4" />
                  admin@bali-kerja.com
                </a>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Events Section */}
      {upcoming.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
              {`${dict["events_upcoming"]} (${upcoming.length})`}
            </h2>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {/* Past Events Archive */}
      {past.length > 0 && (
        <section className="space-y-6 pt-6 border-t border-border/60">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                {`${dict["events_past"]} (${past.length})`}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {dict["events_past_sub"]}
              </p>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 opacity-90">
            {past.map((ev) => (
              <EventCard key={ev.id} event={ev} compact />
            ))}
          </div>
        </section>
      )}

      {/* CTA Banner: pinned to the bottom so it never interrupts the event lists */}
      <FreeEventCta />

      <JsonLd data={breadcrumbsJsonLd} />
    </div>
  );
}

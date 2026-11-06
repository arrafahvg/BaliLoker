export const SOCIAL_LINK_ICONS = ["instagram", "facebook", "whatsapp", "link"] as const;

export type SocialLinkIcon = (typeof SOCIAL_LINK_ICONS)[number];

export interface FloatingSocialLink {
  id: string;
  platform: string;
  icon: SocialLinkIcon;
  href: string;
  badgeText: string;
  handle: string;
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  ctaId: string;
  ctaEn: string;
  enabled: boolean;
}

export const DEFAULT_FLOATING_SOCIAL_LINKS: FloatingSocialLink[] = [
  {
    id: "instagram",
    platform: "Instagram",
    icon: "instagram",
    href: "https://www.instagram.com/bali_kerja/",
    badgeText: "Instagram",
    handle: "@bali_kerja",
    titleId: "Follow BaliKerja di Instagram",
    titleEn: "Follow BaliKerja on Instagram",
    descriptionId: "Dapatkan info lowongan kerja dan update karir terbaru di Bali.",
    descriptionEn: "Get the latest job vacancies and career updates in Bali.",
    ctaId: "Follow us",
    ctaEn: "Follow us",
    enabled: true,
  },
  {
    id: "facebook",
    platform: "Facebook",
    icon: "facebook",
    href: "https://www.facebook.com/people/Lowongan-Kerja-Bali-BaliKerja/61594650992108/",
    badgeText: "Facebook",
    handle: "BaliKerja",
    titleId: "Ikuti BaliKerja di Facebook",
    titleEn: "Follow BaliKerja on Facebook",
    descriptionId: "Ikuti halaman Facebook BaliKerja untuk mendapatkan informasi lowongan kerja terbaru di Bali.",
    descriptionEn: "Follow the BaliKerja Facebook page for the latest job opportunities in Bali.",
    ctaId: "Lihat halaman",
    ctaEn: "Visit page",
    enabled: true,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function parseFloatingSocialLinks(value: unknown): FloatingSocialLink[] {
  if (!Array.isArray(value)) return DEFAULT_FLOATING_SOCIAL_LINKS;

  return value
    .slice(0, 8)
    .filter(isRecord)
    .map((item, index) => {
      const icon = SOCIAL_LINK_ICONS.includes(item.icon as SocialLinkIcon)
        ? (item.icon as SocialLinkIcon)
        : "link";
      return {
        id: boundedText(item.id, 80) || `social-${index + 1}`,
        platform: boundedText(item.platform, 40),
        icon,
        href: boundedText(item.href, 2048),
        badgeText: boundedText(item.badgeText, 40),
        handle: boundedText(item.handle, 100),
        titleId: boundedText(item.titleId, 120),
        titleEn: boundedText(item.titleEn, 120),
        descriptionId: boundedText(item.descriptionId, 500),
        descriptionEn: boundedText(item.descriptionEn, 500),
        ctaId: boundedText(item.ctaId, 40),
        ctaEn: boundedText(item.ctaEn, 40),
        enabled: item.enabled === true,
      };
    });
}

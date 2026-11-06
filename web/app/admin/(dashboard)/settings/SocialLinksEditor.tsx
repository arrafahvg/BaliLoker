"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SOCIAL_LINK_ICONS,
  type FloatingSocialLink,
  type SocialLinkIcon,
} from "@/lib/floating-social-links";

const ICON_LABELS: Record<SocialLinkIcon, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  link: "Generic link",
};

function createSocialLink(index: number): FloatingSocialLink {
  return {
    id: `social-${Date.now()}-${index}`,
    platform: "Facebook",
    icon: "facebook",
    href: "",
    badgeText: "Facebook",
    handle: "",
    titleId: "",
    titleEn: "",
    descriptionId: "",
    descriptionEn: "",
    ctaId: "Buka",
    ctaEn: "Visit",
    enabled: false,
  };
}

export default function SocialLinksEditor({
  initialLinks,
}: {
  initialLinks: FloatingSocialLink[];
}) {
  const [links, setLinks] = useState(initialLinks);
  const updateLink = <K extends keyof FloatingSocialLink>(
    index: number,
    key: K,
    value: FloatingSocialLink[K]
  ) => {
    setLinks((current) =>
      current.map((link, linkIndex) => (linkIndex === index ? { ...link, [key]: value } : link))
    );
  };

  const moveLink = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= links.length) return;
    setLinks((current) => {
      const reordered = [...current];
      [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
      return reordered;
    });
  };

  return (
    <div className="space-y-4">
      {links.map((link, index) => (
        <fieldset key={link.id} className="space-y-4 rounded-xl border border-border p-4">
          <legend className="px-1 text-sm font-semibold text-foreground">
            Social link {index + 1}
          </legend>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[140px] flex-1 space-y-1">
              <Label htmlFor={`social-platform-${link.id}`}>Platform / badge</Label>
              <Input
                id={`social-platform-${link.id}`}
                value={link.platform}
                maxLength={40}
                onChange={(event) => updateLink(index, "platform", event.target.value)}
              />
            </div>
            <div className="min-w-[140px] flex-1 space-y-1">
              <Label htmlFor={`social-icon-${link.id}`}>Logo icon</Label>
              <select
                id={`social-icon-${link.id}`}
                value={link.icon}
                onChange={(event) =>
                  updateLink(index, "icon", event.target.value as SocialLinkIcon)
                }
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground"
              >
                {SOCIAL_LINK_ICONS.map((icon) => (
                  <option key={icon} value={icon}>
                    {ICON_LABELS[icon]}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex h-10 items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={link.enabled}
                onChange={(event) => updateLink(index, "enabled", event.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              Show on site
            </label>
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Move social link ${index + 1} up`}
                disabled={index === 0}
                onClick={() => moveLink(index, -1)}
              >
                ↑
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Move social link ${index + 1} down`}
                disabled={index === links.length - 1}
                onClick={() => moveLink(index, 1)}
              >
                ↓
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Remove social link ${index + 1}`}
                onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`social-url-${link.id}`}>Destination URL</Label>
            <Input
              id={`social-url-${link.id}`}
              type="url"
              inputMode="url"
              placeholder="https://..."
              value={link.href}
              maxLength={2048}
              onChange={(event) => updateLink(index, "href", event.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`social-handle-${link.id}`}>Account name (optional)</Label>
              <Input
                id={`social-handle-${link.id}`}
                value={link.handle}
                maxLength={100}
                onChange={(event) => updateLink(index, "handle", event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`social-badge-${link.id}`}>Card badge</Label>
              <Input
                id={`social-badge-${link.id}`}
                value={link.badgeText}
                maxLength={40}
                onChange={(event) => updateLink(index, "badgeText", event.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-lg bg-secondary/40 p-3 sm:grid-cols-2">
            <p className="text-xs font-semibold text-muted-foreground sm:col-span-2">
              Indonesian content
            </p>
            <div className="space-y-1">
              <Label htmlFor={`social-title-id-${link.id}`}>Title</Label>
              <Input
                id={`social-title-id-${link.id}`}
                value={link.titleId}
                maxLength={120}
                onChange={(event) => updateLink(index, "titleId", event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`social-cta-id-${link.id}`}>Button text</Label>
              <Input
                id={`social-cta-id-${link.id}`}
                value={link.ctaId}
                maxLength={40}
                onChange={(event) => updateLink(index, "ctaId", event.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`social-description-id-${link.id}`}>Description</Label>
              <textarea
                id={`social-description-id-${link.id}`}
                value={link.descriptionId}
                maxLength={500}
                rows={2}
                onChange={(event) => updateLink(index, "descriptionId", event.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-lg bg-secondary/40 p-3 sm:grid-cols-2">
            <p className="text-xs font-semibold text-muted-foreground sm:col-span-2">
              English content
            </p>
            <div className="space-y-1">
              <Label htmlFor={`social-title-en-${link.id}`}>Title</Label>
              <Input
                id={`social-title-en-${link.id}`}
                value={link.titleEn}
                maxLength={120}
                onChange={(event) => updateLink(index, "titleEn", event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`social-cta-en-${link.id}`}>Button text</Label>
              <Input
                id={`social-cta-en-${link.id}`}
                value={link.ctaEn}
                maxLength={40}
                onChange={(event) => updateLink(index, "ctaEn", event.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`social-description-en-${link.id}`}>Description</Label>
              <textarea
                id={`social-description-en-${link.id}`}
                value={link.descriptionEn}
                maxLength={500}
                rows={2}
                onChange={(event) => updateLink(index, "descriptionEn", event.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
        </fieldset>
      ))}

      <Button
        type="button"
        variant="outline"
        disabled={links.length >= 8}
        onClick={() => setLinks((current) => [...current, createSocialLink(current.length + 1)])}
      >
        <Plus className="mr-2 h-4 w-4" />
        Add social link
      </Button>
      <p className="text-xs text-muted-foreground">
        Up to 8 links. Only enabled links with a valid URL appear in the panel. Changes use the
        existing cached settings payload; no extra worker reads or background polling are added.
      </p>
      <input type="hidden" name="floating_social_links" value={JSON.stringify(links)} />
    </div>
  );
}

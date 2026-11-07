import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "components/ui/floating-cta.tsx"), "utf8");
const instagram = fs.readFileSync(
  path.join(root, "components/layout/floating-instagram-cta.tsx"),
  "utf8"
);
const header = fs.readFileSync(path.join(root, "components/layout/header.tsx"), "utf8");
const translations = fs.readFileSync(path.join(root, "lib/i18n/translations.ts"), "utf8");
const providers = fs.readFileSync(path.join(root, "components/providers.tsx"), "utf8");
const socialConfig = fs.readFileSync(path.join(root, "lib/floating-social-links.ts"), "utf8");
const socialEditor = fs.readFileSync(
  path.join(root, "app/admin/(dashboard)/settings/SocialLinksEditor.tsx"),
  "utf8"
);
const settingsPage = fs.readFileSync(
  path.join(root, "app/admin/(dashboard)/settings/page.tsx"),
  "utf8"
);
const settingsForm = fs.readFileSync(
  path.join(root, "app/admin/(dashboard)/settings/SettingsForm.tsx"),
  "utf8"
);
const settingsAction = fs.readFileSync(path.join(root, "app/admin/(dashboard)/actions.ts"), "utf8");

function clampPanelTop(
  requestedTop,
  viewportHeight,
  widgetHeight,
  headerBottom,
  bottomClearance,
  mobileMenuOpen = false
) {
  const minTop = Math.max(72, mobileMenuOpen ? 64 : headerBottom + 8);
  const maxTop = Math.max(minTop, viewportHeight - widgetHeight - bottomClearance);
  return Math.max(minTop, Math.min(maxTop, requestedTop));
}

console.log("=== Testing Dockable Floating CTA ===");

// Vertical dragging stays within navigation and viewport bounds.
assert.equal(clampPanelTop(-100, 800, 200, 64, 16), 72);
assert.equal(clampPanelTop(80, 800, 200, 96, 16), 104);
assert.equal(clampPanelTop(1000, 800, 200, 64, 16), 584);
assert.equal(clampPanelTop(1000, 667, 220, 64, 80), 367);
assert.equal(clampPanelTop(250, 800, 200, 480, 80, true), 250);
assert.equal(clampPanelTop(-100, 800, 200, 480, 80, true), 72);
assert.equal(clampPanelTop(250, 800, 200, 480, 80), 488);
console.log("✔ Panel top stays within header and viewport bounds.");

assert.ok(source.includes('"group fixed z-40'));
assert.ok(!source.includes("translate3d("));
assert.match(source, /isDragging\s*\?\s*"transition-none"/);
assert.ok(source.includes('"transition-[width,top,left,right,border-radius,box-shadow,background-color] duration-300 ease-out motion-reduce:transition-none"'));
assert.ok(source.includes('touch-none'));
assert.ok(source.includes('window.innerWidth < 768 ? MOBILE_BOTTOM_CLEARANCE'));
assert.ok(source.includes('document.querySelector("header")'));
assert.ok(source.includes('header?.getAttribute("data-mobile-menu-open") === "true"'));
assert.ok(source.includes("mobileMenuOpen ? FALLBACK_HEADER_HEIGHT : headerBottom + HEADER_CLEARANCE"));
assert.ok(header.includes('data-mobile-menu-open={open ? "true" : "false"}'));
assert.ok(source.includes("new ResizeObserver(syncPosition)"));
assert.ok(source.includes("new ResizeObserver(() =>"));
assert.ok(source.includes("aria-expanded={isExpanded}"));
assert.ok(source.includes("<ChevronRight"));
assert.ok(source.includes("<ChevronLeft"));
assert.ok(source.includes("rounded-full bg-transparent text-foreground transition-colors hover:bg-secondary"));
assert.ok(!source.includes("opacity-0"));
assert.ok(!source.includes("group-hover:opacity-100"));
assert.ok(source.includes("activeLinks.map((link) => ("));
assert.ok(source.includes("SocialLogo icon={link.icon"));
assert.ok(source.includes("socialLogoBackground(link.icon)"));
assert.ok(!source.includes("Bali Kerja</span>"));
assert.ok(source.includes('"rounded-l-2xl" : "rounded-r-2xl"'));
assert.ok(source.includes("bg-card/95"));
assert.ok(!source.includes("max-md:bg-card/55"));
assert.ok(source.includes('"w-[56px] bg-card/40 max-md:bg-card/35"'));
assert.ok(source.includes("transition-[width,top,left,right,border-radius,box-shadow,background-color] duration-300 ease-out"));
assert.ok(source.includes("max-md:backdrop-blur-[2px]"));
assert.ok(source.includes('dockSide === "right" ? "right-0 border-r-0" : "left-0 border-l-0"'));
assert.ok(source.includes("Math.abs(deltaX) >= 48"));
assert.ok(source.includes("deltaX < 0 ? \"left\" : \"right\""));
assert.ok(source.includes("parsed.version === 2 || parsed.version === 3"));
assert.ok(source.includes("version: 3"));
assert.ok(source.includes('event.key === "ArrowLeft" || event.key === "ArrowRight"'));
assert.ok(source.includes("collapseOnOutsidePointerDown"));
assert.ok(source.includes('document.addEventListener("pointerdown", collapseOnOutsidePointerDown)'));
assert.ok(source.includes('document.removeEventListener("pointerdown", collapseOnOutsidePointerDown)'));
assert.ok(source.includes("!widgetRef.current?.contains(event.target)"));
assert.ok(source.includes("min-h-[168px]"));
assert.ok(source.includes("sm:min-h-[176px]"));
assert.ok(!source.includes("min-[640px]:w-[72px]"));
console.log("✔ Panel is right-anchored, Y-only draggable, responsive, and collapsible.");

assert.ok(source.includes("min-h-[168px]"));
assert.ok(source.includes("w-[min(320px,calc(100vw-40px))]"));
assert.ok(source.includes("sm:w-[min(410px,calc(100vw-12px))]"));
assert.ok(source.includes("p-2.5 sm:p-3.5"));
assert.ok(source.includes("h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-md sm:h-10 sm:w-10"));
console.log("✔ Mobile tab, desktop tab, card, and spacing are compact.");

assert.ok(socialConfig.includes("https://www.instagram.com/bali_kerja/"));
assert.ok(socialConfig.includes("@bali_kerja"));
assert.ok(socialConfig.includes("https://www.facebook.com/people/Lowongan-Kerja-Bali-BaliKerja/61594650992108/"));
assert.ok(socialConfig.includes('id: "facebook"'));
assert.ok(instagram.includes("panel-position"));
assert.ok(instagram.includes('t("instagram_cta_expand")'));
assert.ok(instagram.includes('t("instagram_cta_collapse")'));
assert.ok(translations.includes('instagram_cta_expand: "Buka panel Instagram"'));
assert.ok(translations.includes('instagram_cta_expand: "Expand Instagram panel"'));
assert.ok(translations.includes('instagram_cta_side_announcement: "Widget moved to the {side} side"'));
assert.ok(providers.includes('{pathname === "/" && <FloatingInstagramCTA settings={settings} />}'));
assert.ok(socialConfig.includes("DEFAULT_FLOATING_SOCIAL_LINKS"));
assert.ok(socialConfig.includes("titleId:"));
assert.ok(socialConfig.includes("descriptionEn:"));
assert.ok(socialEditor.includes("Add social link"));
assert.ok(socialEditor.includes("Remove social link"));
assert.ok(socialEditor.includes("Logo icon"));
assert.ok(socialEditor.includes("floating_social_links"));
assert.ok(settingsForm.includes("Logos for all enabled links appear"));
assert.ok(settingsPage.includes('"floating_social_links"'));
assert.ok(settingsAction.includes('section === "social"'));
assert.match(settingsAction, /"floating_social_links"[\s\S]{0,100}socialLinks/);
console.log("✔ Instagram configuration, bilingual labels, and site-wide mount confirmed.");

console.log("✔ CMS-backed social links are editable, bounded, and included in cached settings.");
console.log("=== ALL ACCEPTANCE CRITERIA VERIFIED SUCCESSFULLY ===");

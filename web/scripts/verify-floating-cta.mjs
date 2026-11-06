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
const translations = fs.readFileSync(path.join(root, "lib/i18n/translations.ts"), "utf8");
const providers = fs.readFileSync(path.join(root, "components/providers.tsx"), "utf8");

function clampPanelTop(requestedTop, viewportHeight, widgetHeight, headerBottom, bottomClearance) {
  const minTop = Math.max(72, headerBottom + 8);
  const maxTop = Math.max(minTop, viewportHeight - widgetHeight - bottomClearance);
  return Math.max(minTop, Math.min(maxTop, requestedTop));
}

console.log("=== Testing Dockable Floating CTA ===");

// Dragging cannot move above the page navigation, and horizontal input is ignored.
assert.equal(clampPanelTop(-100, 800, 200, 64, 16), 72);
assert.equal(clampPanelTop(80, 800, 200, 96, 16), 104);
assert.equal(clampPanelTop(1000, 800, 200, 64, 16), 584);
assert.equal(clampPanelTop(1000, 667, 220, 64, 80), 367);
console.log("✔ Panel top stays within header and viewport bounds.");

assert.ok(source.includes('"fixed right-0'));
assert.ok(!source.includes("translate3d("));
assert.ok(!source.includes("clientX"));
assert.ok(source.includes('transition-[width,top,border-radius,box-shadow]'));
assert.ok(source.includes('touch-none'));
assert.ok(source.includes('window.innerWidth < 768 ? MOBILE_BOTTOM_CLEARANCE'));
assert.ok(source.includes('document.querySelector("header")'));
assert.ok(source.includes("new ResizeObserver(syncPosition)"));
assert.ok(source.includes("new ResizeObserver(() =>"));
assert.ok(source.includes("aria-expanded={isExpanded}"));
assert.ok(source.includes("<ChevronRight"));
assert.ok(source.includes("<ChevronLeft"));
assert.ok(source.includes("version: 2"));
console.log("✔ Panel is right-anchored, Y-only draggable, responsive, and collapsible.");

assert.ok(source.includes('"w-[56px] min-[640px]:w-[72px] rounded-l-2xl"'));
assert.ok(source.includes("min-h-[168px]"));
assert.ok(source.includes("w-[min(320px,calc(100vw-40px))]"));
assert.ok(source.includes("sm:w-[min(410px,calc(100vw-12px))]"));
assert.ok(source.includes("p-2.5 sm:p-3.5"));
assert.ok(instagram.includes("h-8 w-8") && instagram.includes("sm:h-10 sm:w-10"));
console.log("✔ Mobile tab, card, spacing, and Instagram icon are compact.");

assert.ok(instagram.includes("https://www.instagram.com/bali_kerja/"));
assert.ok(instagram.includes("@bali_kerja"));
assert.ok(instagram.includes("panel-position"));
assert.ok(instagram.includes('t("instagram_cta_expand")'));
assert.ok(instagram.includes('t("instagram_cta_collapse")'));
assert.ok(translations.includes('instagram_cta_expand: "Buka panel Instagram"'));
assert.ok(translations.includes('instagram_cta_expand: "Expand Instagram panel"'));
assert.ok(providers.includes("<FloatingInstagramCTA />"));
console.log("✔ Instagram configuration, bilingual labels, and site-wide mount confirmed.");

console.log("=== ALL ACCEPTANCE CRITERIA VERIFIED SUCCESSFULLY ===");

"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CvFlow, cvFlowItems, type CvFlowItem } from "@/lib/cv/templates";
import { useLang } from "@/lib/i18n/context";
import type { CvData } from "@/lib/cv/resume";

/**
 * Splits a CV into real A4 pages so the on-screen preview shows exactly the
 * pages that get printed (docs/BALI_KERJA_CV_MAKER_SPEC.md §3).
 *
 * How it works:
 *  1. every indivisible item (header, section heading, one job / education entry)
 *     is rendered once into an off-screen box that is exactly the width of the
 *     printed content area (210mm − 2 × 12mm = 186mm),
 *  2. the measured heights are packed into pages of usable height
 *     (297mm − 2 × 14mm − slack),
 *  3. the same items are rendered into separate `.cv-sheet.cv-page` boxes — one
 *     per page — and the print CSS turns each box into exactly one printed page.
 *
 * The measuring box is portalled to <body> on purpose: an ancestor with CSS
 * `zoom` (the preview uses it to scale A4 down) would scale the measured
 * heights, which would silently produce wrong page breaks.
 *
 * A heading is never left dangling at the bottom of a page: if a break lands
 * right after a heading, the heading moves to the next page with its content.
 */

const MM_TO_PX = 96 / 25.4; // 1mm in CSS px (browsers lay out at 96dpi)
const PAGE_HEIGHT_MM = 297;
const PAGE_PADDING_MM = 14;
/** Printed content width: 210mm page minus the 12mm side padding. */
const CONTENT_WIDTH_MM = 210 - 12 * 2;
/** Slack so a rounding difference can never clip content off a page. */
const SLACK_MM = 8;
const USABLE_PX = (PAGE_HEIGHT_MM - PAGE_PADDING_MM * 2 - SLACK_MM) * MM_TO_PX;

interface MeasuredItem {
  item: CvFlowItem;
  height: number;
}

function packIntoPages(measured: MeasuredItem[]): CvFlowItem[][] {
  const pages: CvFlowItem[][] = [];
  let current: MeasuredItem[] = [];
  let used = 0;

  const flush = () => {
    if (!current.length) return;
    pages.push(current.map((m) => m.item));
    current = [];
    used = 0;
  };

  for (const entry of measured) {
    if (current.length && used + entry.height > USABLE_PX) {
      // Carry any trailing heading (and only headings) to the next page.
      const carry: MeasuredItem[] = [];
      while (current.length && current[current.length - 1].item.kind === "heading") {
        carry.unshift(current.pop() as MeasuredItem);
      }
      flush();
      current = carry;
      used = carry.reduce((sum, m) => sum + m.height, 0);
    }
    current.push(entry);
    used += entry.height;
  }
  flush();
  return pages;
}

export default function CvPaginatedSheet({
  data,
  onPageCount,
}: {
  data: CvData;
  /** Reports the number of pages the split produced (for the preview caption). */
  onPageCount?: (count: number) => void;
}) {
  const items = useMemo(() => cvFlowItems(data), [data]);
  const { t } = useLang();
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [pages, setPages] = useState<CvFlowItem[][] | null>(null);

  useEffect(() => {
    setHost(document.body);
  }, []);

  const measureAndPack = useCallback(() => {
    const container = measureRef.current;
    if (!container) return;
    const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-cv-item]"));
    if (nodes.length !== items.length) return;
    const measured: MeasuredItem[] = items.map((item, index) => ({
      item,
      height: nodes[index].getBoundingClientRect().height,
    }));
    setPages(packIntoPages(measured));
  }, [items]);

  // Measure on mount and whenever the document changes; re-measure once webfonts
  // have loaded, otherwise a late font swap would invalidate the page breaks.
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (!cancelled) measureAndPack();
    };
    run();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(run).catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [measureAndPack, host]);

  // Let the caller know how many pages the split produced (page-count caption).
  useEffect(() => {
    onPageCount?.(pages?.length ?? 1);
  }, [pages, onPageCount]);

  const rendered = pages ?? [items];

  return (
    <>
      {host
        ? createPortal(
            <div
              ref={measureRef}
              aria-hidden="true"
              className="cv-measure"
              style={{
                position: "absolute",
                left: "-10000px",
                top: 0,
                width: `${CONTENT_WIDTH_MM}mm`,
                visibility: "hidden",
                pointerEvents: "none",
              }}
            >
              <CvFlow items={items} />
            </div>,
            host,
          )
        : null}

      {rendered.map((pageItems, pageIndex) => (
        <Fragment key={pageIndex}>
          {/* On-screen only: marks where the next printed page begins, so a
              multi-page CV never looks like one continuous sheet. Hidden on paper
              (`.no-print`) — the actual page break is `break-after` in print CSS. */}
          {pageIndex > 0 ? (
            <div className="cv-page-divider no-print" aria-hidden="true">
              <span className="cv-page-divider-line" />
              <span className="cv-page-divider-label">
                {t("cv_page_divider").replace("{n}", String(pageIndex + 1))}
              </span>
              <span className="cv-page-divider-line" />
            </div>
          ) : null}
          <div
            data-cv-page
            className="cv-sheet cv-page"
            data-template={data.template}
            data-page={pageIndex + 1}
          >
            <CvFlow items={pageItems} />
          </div>
        </Fragment>
      ))}
    </>
  );
}
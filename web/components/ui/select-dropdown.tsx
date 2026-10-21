"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export interface SelectDropdownProps<T extends string = string> {
  /** The currently selected value. */
  value: T;
  /** The options to choose from. */
  options: readonly SelectOption<T>[];
  /** Called with the newly selected value. */
  onChange: (value: T) => void;
  /** Static content rendered inside the trigger, before the current value. */
  prefix?: React.ReactNode;
  /** Icon rendered inside the trigger, before the value. */
  icon?: React.ReactNode;
  /**
   * Shown in place of the value when the current value matches no option
   * (e.g. an empty value meaning "nothing chosen yet"). It is rendered in
   * the muted colour, so the trigger reads as "unset" until a real option
   * is picked.
   */
  placeholder?: string;
  /**
   * How many options the popup shows at once before it starts scrolling.
   * The panel is never taller than this, no matter how much room the
   * viewport has, so the list keeps a stable height while the page is
   * scrolled. Defaults to 7.
   */
  maxVisibleOptions?: number;
  /**
   * Label of a "clear" entry rendered as the first row of the list, e.g.
   * "Semua lokasi" ("All locations"). Clicking it resets the value to
   * `clearValue`, which is how a chosen filter can be undone.
   *
   * Omit it for a dropdown that always has a value (a sort order, for
   * example) — there is nothing to clear there.
   */
  clearLabel?: string;
  /** The value the clear entry sets. Defaults to an empty string. */
  clearValue?: T;
  /** Extra classes for the root wrapper. */
  className?: string;
  /** Extra classes for the trigger button. */
  triggerClassName?: string;
  /** Extra classes for the option list. */
  contentClassName?: string;
  /** Extra classes for a single option row. */
  optionClassName?: string;
  "aria-label"?: string;
}

/**
 * An accessible listbox dropdown built on plain React state — no extra
 * dependency, and the whole look is driven by Tailwind classes.
 *
 * It follows the WAI-ARIA "select-only combobox" pattern:
 *   - the trigger is a `role="combobox"` button carrying `aria-expanded`,
 *     `aria-controls` and `aria-activedescendant`;
 *   - the popup is a `role="listbox"` that takes DOM focus when it opens, so
 *     the screen reader follows the active option through
 *     `aria-activedescendant` instead of moving focus between nodes;
 *   - every option is a `role="option"` with `aria-selected`.
 *
 * Keyboard: ArrowUp/ArrowDown move the highlight, Home/End jump to the ends,
 * Enter/Space selects, Escape closes and returns focus to the trigger, Tab
 * closes. Clicking outside closes as well.
 *
 * The popup is rendered in a **portal on `document.body` with
 * `position: fixed`**. That matters: the hero search bar lives inside a
 * `<section class="overflow-hidden">`, and an absolutely positioned popup
 * would be clipped by it — the lower options would be cut off and could not
 * be clicked. A fixed portal escapes every clipping ancestor, and the panel
 * is placed against the viewport, so it is always fully reachable.
 */
export function SelectDropdown<T extends string = string>({
  value,
  options,
  onChange,
  prefix,
  icon,
  placeholder,
  maxVisibleOptions = 7,
  clearLabel,
  clearValue = "" as T,
  className,
  triggerClassName,
  contentClassName,
  optionClassName,
  "aria-label": ariaLabel,
}: SelectDropdownProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  /** The computed position of the portaled popup. */
  const [panelStyle, setPanelStyle] = React.useState<React.CSSProperties | undefined>(undefined);
  /** `document` only exists on the client, so the portal waits for mount. */
  const [mounted, setMounted] = React.useState(false);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);

  React.useEffect(() => setMounted(true), []);

  // `useId` is stable across renders; strip the characters React uses so the
  // result is a valid, predictable id fragment.
  const baseId = `sd-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const triggerId = `${baseId}-trigger`;
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  /**
   * The rows of the list. The optional "clear" entry comes first, so it is
   * the row the keyboard lands on when nothing is chosen yet, and it is
   * always in the same place — the top of the list.
   */
  const rows = React.useMemo(() => {
    const list: Array<{ value: T; label: string; isClear: boolean }> = [];
    if (clearLabel !== undefined) {
      list.push({ value: clearValue, label: clearLabel, isClear: true });
    }
    for (const option of options) {
      list.push({ value: option.value, label: option.label, isClear: false });
    }
    return list;
  }, [options, clearLabel, clearValue]);

  /**
   * Places the popup against the trigger, inside the viewport.
   *
   * The panel is **never taller than `maxVisibleOptions` rows** — a list of
   * 32 categories must not grow to fill the whole screen, and it must keep
   * the same height while the page is scrolled (otherwise it would stretch
   * as more room became available below the trigger). Anything beyond that
   * is reached by scrolling inside the panel.
   *
   * The list is placed below the trigger when it fits there, above it when
   * there is more room above, and otherwise it is capped to the roomier
   * side and scrolls internally. The panel is never taller than the space
   * it has, so it can never run off the screen.
   */
  const positionPanel = React.useCallback(() => {
    const trigger = triggerRef.current;
    const panel = listRef.current;
    if (!trigger || !panel) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const width = Math.max(rect.width, 224);
    const margin = 8;

    // The trigger has been scrolled out of view, so the panel would be
    // stranded off-screen with it. Close the popup instead: the user has
    // scrolled away from the control it belongs to.
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
      setOpen(false);
      return;
    }

    // Fix the width BEFORE measuring: the text wraps differently at a
    // narrower width, so the content height has to be read at the final
    // width.
    panel.style.width = `${width}px`;
    const contentHeight = panel.scrollHeight;

    // The height of one option row and the panel's own padding, measured
    // from the DOM so the cap survives any change to the option styling.
    const firstOption = panel.querySelector<HTMLElement>('[role="option"]');
    const optionHeight = firstOption
      ? firstOption.getBoundingClientRect().height
      : 36;
    const panelStyles = window.getComputedStyle(panel);
    const padding =
      (parseFloat(panelStyles.paddingTop) || 0) +
      (parseFloat(panelStyles.paddingBottom) || 0);

    // The height the panel would have if it showed exactly
    // `maxVisibleOptions` rows.
    const rowCap = optionHeight * maxVisibleOptions + padding;
    const desiredHeight = Math.min(contentHeight, rowCap);

    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const spaceAbove = rect.top - gap;

    let top: number;
    let maxHeight: number;
    if (desiredHeight <= spaceBelow) {
      top = rect.bottom + gap;
      maxHeight = desiredHeight;
    } else if (desiredHeight <= spaceAbove) {
      top = rect.top - gap - desiredHeight;
      maxHeight = desiredHeight;
    } else if (spaceBelow >= spaceAbove) {
      top = rect.bottom + gap;
      maxHeight = Math.min(desiredHeight, spaceBelow);
    } else {
      maxHeight = Math.min(desiredHeight, spaceAbove);
      top = rect.top - gap - maxHeight;
    }

    // Right-aligned with the trigger, but never off the viewport.
    const left = Math.max(
      margin,
      Math.min(rect.right - width, window.innerWidth - width - margin)
    );

    setPanelStyle({ top, left, width, maxHeight });
  }, [maxVisibleOptions]);

  // Place the popup as soon as it opens (before the browser paints).
  React.useLayoutEffect(() => {
    if (!open) return;
    positionPanel();
  }, [open, positionPanel, options.length]);

  // Keep it in place when the page scrolls or the window resizes.
  React.useEffect(() => {
    if (!open) return;
    const onChange = () => positionPanel();
    window.addEventListener("scroll", onChange, true);
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("scroll", onChange, true);
      window.removeEventListener("resize", onChange);
    };
  }, [open, positionPanel]);

  // Close when the user clicks outside of the dropdown. The popup lives in a
  // portal, so it is checked separately from the trigger wrapper.
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // When the popup opens, move DOM focus into the listbox and start the
  // highlight on the option that is currently selected.
  // `preventScroll` matters: the browser would otherwise scroll the focused
  // listbox into view, which moves the trigger and invalidates the
  // place-above/place-below measurement.
  React.useEffect(() => {
    if (!open) return;
    // Start the highlight on the row that is currently chosen — the clear
    // entry when nothing is chosen, otherwise the selected option.
    const rowIndex = rows.findIndex((r) => r.value === value);
    setActiveIndex(rowIndex >= 0 ? rowIndex : 0);
    listRef.current?.focus({ preventScroll: true });
  }, [open, value, rows]);

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const select = (row: { value: T; label: string; isClear: boolean }) => {
    onChange(row.value);
    close(true);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        setActiveIndex((i) => (i + 1) % rows.length);
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        setActiveIndex((i) => (i - 1 + rows.length) % rows.length);
        return;
      case "Home":
        if (!open) return;
        event.preventDefault();
        setActiveIndex(0);
        return;
      case "End":
        if (!open) return;
        event.preventDefault();
        setActiveIndex(options.length - 1);
        return;
      case "Enter":
      case " ": {
        // preventDefault stops the browser from synthesising a click for the
        // trigger button, which would toggle the popup a second time.
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        const option = rows[activeIndex];
        if (option) select(option);
        return;
      }
      case "Escape":
        if (!open) return;
        event.preventDefault();
        close(true);
        return;
      case "Tab":
        // Let focus move on, but do not leave the popup open behind it.
        if (open) setOpen(false);
        return;
      default:
        return;
    }
  };

  return (
    <div ref={rootRef} className={cn("relative", className)} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? optionId(activeIndex) : undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex cursor-pointer items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm shadow-sm transition-all",
          "border-gray-200 hover:border-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          open && "border-gray-300",
          triggerClassName
        )}
      >
        {icon}
        {prefix}
        {/* Nothing selected -> the muted placeholder; otherwise the label of
            the chosen option. The raw value is the last resort, so the
            trigger can never render blank. */}
        <span
          className={cn(
            "truncate font-medium",
            selected ? "text-gray-800" : "text-gray-400"
          )}
        >
          {selected?.label ?? placeholder ?? value}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-gray-400 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={triggerId}
            aria-activedescendant={optionId(activeIndex)}
            style={{
              // `fixed` + a portal: the panel is placed against the viewport
              // and no ancestor can clip it.
              position: "fixed",
              top: panelStyle?.top ?? 0,
              left: panelStyle?.left ?? 0,
              width: panelStyle?.width,
              maxHeight: panelStyle?.maxHeight,
              // Hidden until the first measurement has placed it.
              visibility: panelStyle ? "visible" : "hidden",
            }}
            className={cn(
              // `z-[110]`: above the route-loading overlay (`z-[100]`), so an
              // open dropdown stays clickable while a navigation is in
              // flight instead of having its clicks swallowed by the scrim.
              "z-[110] overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white p-1 shadow-lg focus:outline-none",
              contentClassName
            )}
          >
            {rows.map((row, index) => {
              const isSelected = row.value === value;
              const isActive = index === activeIndex;
              return (
                <li
                  key={row.isClear ? "__clear" : row.value}
                  id={optionId(index)}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => select(row)}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                    isActive ? "bg-gray-100 text-gray-900" : "text-gray-700",
                    // The clear entry is separated from the real options so it
                    // reads as a reset action rather than another filter.
                    row.isClear && "mb-1 border-b border-gray-100 pb-2.5",
                    !row.isClear && optionClassName
                  )}
                >
                  {row.isClear && (
                    <X className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
                  )}
                  <span className="flex-1 truncate">{row.label}</span>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}
"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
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
 */
export function SelectDropdown<T extends string = string>({
  value,
  options,
  onChange,
  prefix,
  icon,
  placeholder,
  className,
  triggerClassName,
  contentClassName,
  optionClassName,
  "aria-label": ariaLabel,
}: SelectDropdownProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  /** True when the popup is placed above the trigger instead of below it. */
  const [dropUp, setDropUp] = React.useState(false);
  /** Height cap for the popup, so it never runs off the viewport. */
  const [maxHeight, setMaxHeight] = React.useState<number | undefined>(undefined);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);

  // `useId` is stable across renders; strip the characters React uses so the
  // result is a valid, predictable id fragment.
  const baseId = `sd-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const triggerId = `${baseId}-trigger`;
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  // Close when the user clicks outside of the dropdown.
  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // When the popup opens, move DOM focus into the listbox and start the
  // highlight on the option that is currently selected.
  // `preventScroll` matters: the browser would otherwise scroll the focused
  // listbox into view, which moves the trigger and invalidates the
  // place-above/place-below measurement below.
  React.useEffect(() => {
    if (!open) return;
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    listRef.current?.focus({ preventScroll: true });
  }, [open, selectedIndex]);

  // Place the popup above the trigger when there is no room below it, and cap
  // its height to the room that is actually available — a long list then
  // scrolls inside the panel instead of running off the viewport.
  // `useLayoutEffect` runs before the browser paints, so the panel is never
  // shown in the wrong place or at the wrong size for even one frame.
  React.useLayoutEffect(() => {
    if (!open) return;
    const panel = listRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;
    const triggerRect = trigger.getBoundingClientRect();
    // `scrollHeight` is the natural height of the list, ignoring the cap.
    const contentHeight = panel.scrollHeight;
    const gap = 8;
    const spaceBelow = window.innerHeight - triggerRect.bottom - gap;
    const spaceAbove = triggerRect.top - gap;
    const flip = spaceAbove > spaceBelow;
    const available = Math.max(spaceBelow, spaceAbove);
    setDropUp(flip);
    setMaxHeight(
      Math.max(120, Math.min(contentHeight, available, window.innerHeight * 0.6))
    );
  }, [open, options.length]);

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const select = (option: SelectOption<T>) => {
    onChange(option.value);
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
        setActiveIndex((i) => (i + 1) % options.length);
        return;
      case "ArrowUp":
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        setActiveIndex((i) => (i - 1 + options.length) % options.length);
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
        const option = options[activeIndex];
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

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={triggerId}
          aria-activedescendant={optionId(activeIndex)}
          style={maxHeight ? { maxHeight } : undefined}
          className={cn(
            // `overflow-y-auto`: a long list (the location picker has nine
            // entries) scrolls inside the panel instead of running off the
            // bottom of the viewport. The actual cap is set inline above.
            "absolute right-0 z-50 min-w-48 overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white p-1 shadow-lg focus:outline-none",
            dropUp ? "bottom-full mb-2" : "top-full mt-2",
            contentClassName
          )}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <li
                key={option.value}
                id={optionId(index)}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => select(option)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                  isActive ? "bg-gray-100 text-gray-900" : "text-gray-700",
                  optionClassName
                )}
              >
                <span>{option.label}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

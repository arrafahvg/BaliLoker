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
  className,
  triggerClassName,
  contentClassName,
  optionClassName,
  "aria-label": ariaLabel,
}: SelectDropdownProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);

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
  React.useEffect(() => {
    if (!open) return;
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    listRef.current?.focus();
  }, [open, selectedIndex]);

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
        {/* Fall back to the raw value so the trigger can never render blank
            if the current value is not in the options list. */}
        <span className="font-medium text-gray-800">{selected?.label ?? value}</span>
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
          className={cn(
            "absolute right-0 top-full z-50 mt-2 min-w-48 overflow-hidden rounded-xl border border-gray-200 bg-white p-1 shadow-lg focus:outline-none",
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

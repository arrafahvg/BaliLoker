"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  COUNTRY_CODES,
  type CountryCode,
  findCountryCode,
  parsePhoneInput,
  stripDigits,
} from "@/lib/phone";
import { cn } from "@/lib/utils";

interface WhatsAppPhoneInputProps {
  /** Full digits-only international number (e.g. `6281234567890`). */
  value: string;
  /** Emits the full digits-only international number (or `""`). */
  onChange: (full: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  "aria-label"?: string;
}

/** Shared field styling mirroring @/components/ui/input so both parts look like one input. */
const fieldBase =
  "flex h-11 appearance-none border border-input bg-background text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50";

/** Left pill: country code select. Chevron lives inside this pill so it's
 *  obvious it's a clickable dropdown trigger. */
const selectBase = cn(
  fieldBase,
  "w-auto rounded-xl border-r-0 px-3 pr-9 cursor-pointer hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50",
);

/** Right pill: local-digit text input. */
const inputBase = cn(
  fieldBase,
  "flex-1 rounded-xl border-l-0 border-r-0 px-3 py-2 placeholder:text-muted-foreground",
);

/** Focus ring wraps both pills when either has focus. */
const focusRing =
  "focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/40";

/**
 * Reusable WhatsApp / phone input with a left-attached country code dropdown.
 *
 * Parent form state holds the full digits-only international number
 * (`${countryCode}${localDigits}`). Only `localDigits` is rendered inside the
 * text `<input>`. All formatting (`+`, spaces, dashes, leading `0`) is stripped
 * in real time and duplicate country codes / trunk zeros are normalized away.
 */
export function WhatsAppPhoneInput({
  value,
  onChange,
  placeholder,
  disabled,
  required,
  invalid,
  "aria-label": ariaLabel,
}: WhatsAppPhoneInputProps) {
  const [countryCode, setCountryCode] = useState<CountryCode>(COUNTRY_CODES[0]); // ID (+62)

  // Keep the dropdown in sync with an externally-provided full value (prefill / paste).
  useEffect(() => {
    if (!value) return;
    const matched = findCountryCode(stripDigits(value));
    const c = matched ? COUNTRY_CODES.find((x) => x.code === matched) : undefined;
    if (c && c.code !== countryCode.code) setCountryCode(c);
  }, [value, countryCode.code]);

  // Digits rendered inside the text input (country code + leading zeros stripped).
  const localDigits = useMemo(() => {
    if (!value) return "";
    let digits = value;
    if (digits.startsWith(countryCode.code)) {
      digits = digits.slice(countryCode.code.length);
    }
    return digits.replace(/^0+/, "");
  }, [value, countryCode.code]);

  const inputPlaceholder = useMemo(
    () => placeholder ?? COUNTRY_CODES.find((c) => c.code === countryCode.code)?.placeholder ?? "",
    [placeholder, countryCode.code],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      // Clearing the field clears the stored number entirely.
      if (raw === "") {
        onChange("");
        return;
      }
      const parsed = parsePhoneInput(raw, countryCode.code);
      // Auto-switch the dropdown when a leading `+` matched a different country.
      if (parsed.matched !== countryCode.code) {
        const c = COUNTRY_CODES.find((x) => x.code === parsed.matched);
        if (c) setCountryCode(c);
      }
      // Only emit a non-empty full number when there are real local digits.
      onChange(parsed.local ? parsed.full : "");
    },
    [countryCode.code, onChange],
  );

  const handleCountryChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const code = e.target.value;
      const c = COUNTRY_CODES.find((x) => x.code === code);
      if (!c) return;
      setCountryCode(c);
      // Preserve localDigits; emit ${newCode}${local} (or "" when empty).
      onChange(localDigits ? `${code}${localDigits}` : "");
    },
    [localDigits, onChange],
  );

  return (
    <div
      className={cn(
        "relative inline-flex items-center gap-2",
        focusRing,
      )}
      role="group"
      aria-label={ariaLabel ?? "Nomor WhatsApp / Phone"}
    >
      {/* Country code pill — chevron lives inside this wrapper so it reads as a dropdown trigger. */}
      <div className="relative">
        <select
          value={countryCode.code}
          onChange={handleCountryChange}
          disabled={disabled}
          required={required}
          aria-label="Country code"
          className={selectBase}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground group-hover:text-foreground transition-colors"
          aria-hidden
        />
      </div>
      <input
        type="tel"
        inputMode="numeric"
        maxLength={14}
        value={localDigits}
        onChange={handleInputChange}
        placeholder={inputPlaceholder}
        disabled={disabled}
        required={required}
        aria-invalid={invalid || undefined}
        className={inputBase}
      />
    </div>
  );
}

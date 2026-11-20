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

/** Same styling as @/components/ui/input so each pill matches existing inputs. */
const baseInput =
  "flex h-11 items-center rounded-xl border border-input bg-background text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50";

/** Left country code pill — clickable dropdown trigger. appearance-none hides
 *  the browser's native dropdown arrow so only our ChevronDown shows. */
const selectBase = cn(
  baseInput,
  "appearance-none w-auto px-2 pr-9 cursor-pointer text-sm",
  "hover:bg-secondary/50 disabled:cursor-not-allowed disabled:opacity-50",
);

/** Right number input pill. */
const inputBase = cn(
  baseInput,
  "flex-1 px-3 py-2 placeholder:text-muted-foreground",
);

/**
 * Reusable WhatsApp / phone input with two separate pills:
 * a left country code dropdown and a right local-digit input.
 * Each pill has its own border, rounded corners, and focus ring.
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
  // If stripping zeros would empty the value, keep the digits so a leading `0`
  // (e.g. `0812…`) remains visible while typing.
  const localDigits = useMemo(() => {
    if (!value) return "";
    let digits = value;
    if (digits.startsWith(countryCode.code)) {
      digits = digits.slice(countryCode.code.length);
    }
    const stripped = digits.replace(/^0+/, "");
    return stripped !== "" ? stripped : digits;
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
      // Always emit the full international number (digits-only, no `+`).
      onChange(parsed.full);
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
    <div className="inline-flex items-center gap-2" role="group" aria-label={ariaLabel ?? "Nomor WhatsApp / Phone"}>
      {/* Country code pill — chevron lives inside so it reads as a dropdown trigger. */}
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
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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

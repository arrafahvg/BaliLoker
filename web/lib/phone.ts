/**
 * Shared phone/WhatsApp normalization for /post-job.
 *
 * Storage contract: digits-only international number with country code, no `+`,
 * e.g. `6281234567890`, `61412345678`, `6591234567`. The same format is stored
 * in the database and rendered into https://wa.me/<number> links.
 */

export interface CountryCode {
  /** E.164 country calling code without `+`. */
  code: string;
  /** Dropdown label, e.g. `ID (+62)`. */
  label: string;
  /** Placeholder shown inside the local-digit input. */
  placeholder: string;
}

export const COUNTRY_CODES: CountryCode[] = [
  { code: "62", label: "ID (+62)", placeholder: "81234567890" },
  { code: "61", label: "AU (+61)", placeholder: "412345678" },
  { code: "65", label: "SG (+65)", placeholder: "91234567" },
  { code: "60", label: "MY (+60)", placeholder: "123456789" },
  { code: "1", label: "US/CA (+1)", placeholder: "2025550123" },
  { code: "44", label: "UK (+44)", placeholder: "7700900077" },
  { code: "33", label: "FR (+33)", placeholder: "612345678" },
  { code: "49", label: "DE (+49)", placeholder: "15123456789" },
  { code: "31", label: "NL (+31)", placeholder: "612345678" },
  { code: "81", label: "JP (+81)", placeholder: "9012345678" },
  { code: "82", label: "KR (+82)", placeholder: "1012345678" },
  { code: "91", label: "IN (+91)", placeholder: "9876543210" },
  { code: "63", label: "PH (+63)", placeholder: "9171234567" },
  { code: "66", label: "TH (+66)", placeholder: "812345678" },
  { code: "84", label: "VN (+84)", placeholder: "912345678" },
  { code: "971", label: "AE (+971)", placeholder: "501234567" },
];

const DEFAULT_CODE = "62";

/** Remove every non-digit character. */
export function stripDigits(raw: string): string {
  return String(raw ?? "").replace(/\D/g, "");
}

/**
 * Match a digit string to a country code, longest prefix first so that
 * `971` / `62` win over `1`. Returns undefined when nothing matches.
 */
export function findCountryCode(digits: string): string | undefined {
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  return sorted.find((c) => digits.startsWith(c.code))?.code;
}

/** Resolve a country code, falling back to Indonesia (+62). */
export function resolveCountryCode(digits: string): string {
  return findCountryCode(digits) ?? DEFAULT_CODE;
}

/**
 * Parsed result of a raw user input.
 *
 * `local`   — digits shown inside the local field (country code + trunk zeros stripped)
 * `full`    — `${countryCode}${local}`, the value stored in form state / DB
 * `matched` — country code detected from a leading `+`, else the active code
 */
export interface ParsedPhone {
  local: string;
  full: string;
  matched: string;
}

/**
 * Sanitize a raw onChange/paste value against an active country code.
 *
 * Rules applied (in order):
 *  1. Smart `+` paste: when the raw input starts with `+`, strip non-digits,
 *     match against the country code list (longest first) and switch to it.
 *  2. Strip all formatting characters (done by digit stripping).
 *  3. Prevent duplicate country code: when digits start with the active code
 *     and there are meaningful digits after it, drop the leading code.
 *  4. Strip national trunk zeros (leading `0`). If stripping would leave
 *     nothing, keep the digits as-is so typing a leading `0` (e.g. `0812…`)
 *     doesn't wipe the input.
 */
export function parsePhoneInput(raw: string, countryCode: string): ParsedPhone {
  let digits = stripDigits(raw);
  let code = countryCode || DEFAULT_CODE;

  // 1) Smart `+` paste detection.
  if (String(raw ?? "").startsWith("+") && digits.length > 0) {
    const matched = findCountryCode(digits);
    if (matched) {
      code = matched;
      digits = digits.slice(code.length);
    }
  }

  // 2) Prevent duplicate country code.
  if (
    code &&
    digits.startsWith(code) &&
    digits.length > code.length &&
    digits.slice(code.length).replace(/^0+/, "").length > 0
  ) {
    digits = digits.slice(code.length);
  }

  // 3) Strip national trunk zeros — keep digits if stripping would empty.
  const stripped = digits.replace(/^0+/, "");
  let local = stripped !== "" ? stripped : digits;

  // 4) Cap total digits at 15 (E.164 maximum) so we never store more than
  //    a valid international number allows.
  const maxLocal = 15 - code.length;
  if (local.length > maxLocal) {
    local = local.slice(0, maxLocal);
  }

  return { local, full: `${code}${local}`, matched: code };
}

/**
 * Backend fallback normalizer: strip non-digits; convert a leading `08`
 * (national Indonesian format) to `628...`. Empty input stays empty.
 */
export function normalizePhone(raw: string): string {
  const digits = stripDigits(raw);
  if (!digits) return "";
  if (digits.startsWith("08")) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

/** E.164 validation: 8–15 digits, no leading 0, no `+`. `62` numbers ≥10 digits. */
export function isValidPhone(value: string): boolean {
  const digits = stripDigits(value);
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) return false;
  if (digits.startsWith("62")) {
    return /^62[1-9][0-9]{7,12}$/.test(digits);
  }
  return true;
}

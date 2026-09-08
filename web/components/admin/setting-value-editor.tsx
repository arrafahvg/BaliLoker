"use client";

import { useMemo, useState } from "react";
import { Code2, ListOrdered, ToggleLeft, Type, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * Type-aware editor for JSONB setting values (spec §54/§55). Replaces the raw
 * JSON textarea with labeled inputs:
 *  - string  → text input
 *  - number  → number input
 *  - boolean → toggle
 *  - list    → one item per line
 *  - object  → one labeled row per key (auto-detects numbers)
 * Nested/complex values (and an explicit "Raw JSON" mode) fall back to a JSON
 * textarea. Serializes back to JSON into a hidden `value` field so the
 * existing server actions keep working unchanged.
 */

type Kind = "string" | "number" | "boolean" | "list" | "object" | "json";

function detectKind(v: unknown): Kind {
  if (typeof v === "string") return "string";
  if (typeof v === "number") return "number";
  if (typeof v === "boolean") return "boolean";
  if (Array.isArray(v) && v.every((x) => x === null || typeof x !== "object")) return "list";
  if (v && typeof v === "object" && Object.values(v).every((x) => x === null || typeof x !== "object")) return "object";
  return "json";
}

const humanize = (k: string) =>
  k.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const KIND_META: Record<Exclude<Kind, "json">, { icon: React.ComponentType<{ className?: string }>; label: string }> = {
  string: { icon: Type, label: "Text" },
  number: { icon: Hash, label: "Number" },
  boolean: { icon: ToggleLeft, label: "On/Off" },
  list: { icon: ListOrdered, label: "List" },
  object: { icon: Code2, label: "Fields" },
};

export default function ValueEditor({ value }: { value: unknown }) {
  const initialKind = detectKind(value);
  const [kind, setKind] = useState<Kind>(initialKind);
  const [stringVal, setStringVal] = useState(initialKind === "string" ? String(value) : "");
  const [numberVal, setNumberVal] = useState(initialKind === "number" ? String(value) : "0");
  const [boolVal, setBoolVal] = useState(value === true);
  const [listVal, setListVal] = useState(
    Array.isArray(value) ? (value as unknown[]).map((x) => String(x)).join("\n") : ""
  );
  const [objVal, setObjVal] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = {};
    if (initialKind === "object") {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) o[k] = String(v);
    }
    return o;
  });
  const [raw, setRaw] = useState(() => {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  });

  const serialized = useMemo(() => {
    switch (kind) {
      case "string":
        return JSON.stringify(stringVal);
      case "number": {
        const n = Number(numberVal);
        return JSON.stringify(Number.isFinite(n) ? n : numberVal);
      }
      case "boolean":
        return JSON.stringify(boolVal);
      case "list":
        return JSON.stringify(listVal.split("\n").map((s) => s.trim()).filter(Boolean));
      case "object": {
        const o: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(objVal)) {
          o[k] = v !== "" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v.trim()) : v;
        }
        return JSON.stringify(o);
      }
      default:
        return raw;
    }
  }, [kind, stringVal, numberVal, boolVal, listVal, objVal, raw]);

  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="space-y-3">
      {/* Kind switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {initialKind !== "json" &&
          (Object.keys(KIND_META) as Exclude<Kind, "json">[]).map((k) => {
            const M = KIND_META[k];
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn(
                  "flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  kind === k
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
                )}
              >
                <M.icon className="h-3.5 w-3.5" />
                {M.label}
              </button>
            );
          })}
        <button
          type="button"
          onClick={() => setKind("json")}
          className={cn(
            "flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
            kind === "json"
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
          )}
        >
          <Code2 className="h-3.5 w-3.5" />
          Raw JSON
        </button>
      </div>

      {/* Type-aware inputs */}
      {kind === "string" && (
        <Input value={stringVal} onChange={(e) => setStringVal(e.target.value)} />
      )}

      {kind === "number" && (
        <Input
          type="number"
          step="any"
          value={numberVal}
          onChange={(e) => setNumberVal(e.target.value)}
        />
      )}

      {kind === "boolean" && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            checked={boolVal}
            onChange={(e) => setBoolVal(e.target.checked)}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          {boolVal ? "Enabled (true)" : "Disabled (false)"}
        </label>
      )}

      {kind === "list" && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            One item per line
          </label>
          <textarea
            value={listVal}
            onChange={(e) => setListVal(e.target.value)}
            rows={4}
            className={inputCls}
          />
        </div>
      )}

      {kind === "object" && (
        <div className="space-y-2">
          {Object.keys(objVal).length === 0 && (
            <p className="text-xs text-muted-foreground">This object has no keys.</p>
          )}
          {Object.entries(objVal).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[1fr_2fr] items-center gap-2">
              <label
                htmlFor={`vse-${k}`}
                className="truncate text-xs font-medium text-muted-foreground"
                title={k}
              >
                {humanize(k)}
              </label>
              <input
                id={`vse-${k}`}
                value={v}
                onChange={(e) => setObjVal((o) => ({ ...o, [k]: e.target.value }))}
                className={inputCls}
              />
            </div>
          ))}
        </div>
      )}

      {kind === "json" && (
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Raw JSON — invalid JSON will be stored as plain text
          </label>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={6}
            className={cn(inputCls, "font-mono text-xs")}
          />
        </div>
      )}

      {/* Preview + serialized payload for the existing server action */}
      <p className="truncate text-[11px] text-muted-foreground" title={serialized}>
        Stored value: <span className="font-mono">{serialized}</span>
      </p>
      <input type="hidden" name="value" value={serialized} />
    </div>
  );
}


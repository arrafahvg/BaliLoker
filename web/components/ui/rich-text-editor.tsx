"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Lightweight rich-text editor built on contentEditable — zero new
 * dependencies, React 19 / Next 15 compatible, and it keeps pasted
 * ChatGPT/email formatting (TipTap inlines everything into the DOM via
 * execCommand, preserving bold, italic, underline, strike, bullets and
 * numbered lists). The parent stores sanitized-limited HTML.
 */

function ToolButton({
  title, onRun, active, children,
}: {
  title: string;
  onRun: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={(e) => {
        e.preventDefault();
        onRun();
      }}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
        active && "bg-primary/10 text-primary",
      )}
    >
      {children}
    </button>
  );
}

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  /** Compact bar: bold/italic/underline/strike only (for the ticker). */
  inlineOnly?: boolean;
  id?: string;
}

export default function RichTextEditor({
  value, onChange, placeholder, minHeight = 140, inlineOnly = false, id,
}: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Record<string, boolean>>({});

  // Keep the DOM in sync when the value changes from outside (reset, edit load).
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== value) el.innerHTML = value || "";
  }, [value]);

  const refreshActive = () => {
    try {
      setActive({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        strikeThrough: document.queryCommandState("strikeThrough"),
        insertUnorderedList: document.queryCommandState("insertUnorderedList"),
        insertOrderedList: document.queryCommandState("insertOrderedList"),
      });
    } catch {
      /* unsupported browser */
    }
  };

  const run = (command: string) => {
    ref.current?.focus();
    try {
      document.execCommand(command, false);
    } catch {
      /* noop */
    }
    emit();
    refreshActive();
  };

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    onChange(el.innerHTML);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-input bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/40">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-card/60 px-2 py-1.5" role="toolbar" aria-label="Format">
        <ToolButton title="Bold (Ctrl+B)" onRun={() => run("bold")} active={active.bold}>
          <Bold className="h-4 w-4" />
        </ToolButton>
        <ToolButton title="Italic (Ctrl+I)" onRun={() => run("italic")} active={active.italic}>
          <Italic className="h-4 w-4" />
        </ToolButton>
        <ToolButton title="Underline (Ctrl+U)" onRun={() => run("underline")} active={active.underline}>
          <Underline className="h-4 w-4" />
        </ToolButton>
        <ToolButton title="Strikethrough" onRun={() => run("strikeThrough")} active={active.strikeThrough}>
          <Strikethrough className="h-4 w-4" />
        </ToolButton>
        {!inlineOnly && (
          <>
            <span className="mx-1 h-5 w-px bg-border" aria-hidden />
            <ToolButton title="Bullet list" onRun={() => run("insertUnorderedList")} active={active.insertUnorderedList}>
              <List className="h-4 w-4" />
            </ToolButton>
            <ToolButton title="Numbered list" onRun={() => run("insertOrderedList")} active={active.insertOrderedList}>
              <ListOrdered className="h-4 w-4" />
            </ToolButton>
          </>
        )}
      </div>
      <div
        ref={ref}
        id={id}
        role="textbox"
        aria-multiline={!inlineOnly}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
        onKeyUp={refreshActive}
        onMouseUp={refreshActive}
        className="richtext-area max-h-72 overflow-y-auto px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none empty:before:cursor-text empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
        style={{ minHeight }}
      />
    </div>
  );
}

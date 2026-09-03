"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface DropdownMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function DropdownMenu({ open, onOpenChange, children }: DropdownMenuProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0"
        onClick={() => onOpenChange(false)}
        aria-hidden
      />
      <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-border bg-background shadow-lg">
        {children}
      </div>
    </div>
  );
}

interface DropdownMenuTriggerProps {
  asChild?: boolean;
  children: React.ReactNode;
}

export function DropdownMenuTrigger({ asChild, children }: DropdownMenuTriggerProps) {
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<{ onClick?: () => void }>, {
      onClick: () => {},
    });
  }
  return <button>{children}</button>;
}

interface DropdownMenuContentProps {
  align?: "start" | "end" | "center";
  children: React.ReactNode;
  className?: string;
}

export function DropdownMenuContent({ align = "end", children, className }: DropdownMenuContentProps) {
  return (
    <div
      className={cn(
        "py-1",
        align === "end" && "items-end",
        align === "center" && "items-center",
        align === "start" && "items-start",
        className
      )}
    >
      {children}
    </div>
  );
}

interface DropdownMenuItemProps {
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
  asChild?: boolean;
}

export function DropdownMenuItem({ onClick, className, children, asChild }: DropdownMenuItemProps) {
  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<{ onClick?: () => void }>, {
      onClick,
    });
  }
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center px-3 py-2 text-sm text-foreground transition-colors hover:bg-secondary focus:bg-secondary focus:outline-none",
        className
      )}
    >
      {children}
    </button>
  );
}

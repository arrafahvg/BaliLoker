"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Briefcase, LayoutGrid, PlusCircle } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export default function BottomNav() {
  const { t } = useLang();
  const pathname = usePathname();

  const items = [
    { to: "/", label: t("nav_home"), icon: Home },
    { to: "/jobs", label: t("nav_jobs"), icon: Briefcase },
    { to: "/post-job", label: t("nav_post"), icon: PlusCircle, primary: true },
    { to: "/categories", label: t("nav_categories"), icon: LayoutGrid },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-md md:hidden">
      <div className="mx-auto flex h-16 max-w-md items-stretch justify-around px-2">
        {items.map((item) => {
          const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(item.to));
          const Icon = item.icon;
          if (item.primary) {
            return (
              <Link key={item.to} href={item.to} className="flex flex-1 flex-col items-center justify-center">
                <span className="-mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="mt-0.5 text-[10px] font-semibold text-primary">{item.label}</span>
              </Link>
            );
          }
          return (
            <Link
              key={item.to}
              href={item.to}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
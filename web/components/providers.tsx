"use client";

import { LanguageProvider } from "@/lib/i18n/context";
import Header from "./layout/header";
import Footer from "./layout/footer";
import BottomNav from "./layout/bottom-nav";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="flex-1 pb-bottomnav">{children}</main>
        <Footer />
        <BottomNav />
      </div>
    </LanguageProvider>
  );
}
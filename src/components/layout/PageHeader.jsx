import React from "react";

export default function PageHeader({ title, subtitle, children }) {
  return (
    <section className="border-b border-border bg-gradient-to-b from-primary/[0.05] to-transparent">
      <div className="container-page py-8 sm:py-10">
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{subtitle}</p>}
        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  );
}
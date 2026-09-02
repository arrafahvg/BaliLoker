import type { Job } from "@/types";

export function waMessage(job: Job, lang: "id" | "en"): string {
  return lang === "id"
    ? `Halo, saya tertarik dengan lowongan ${job.title} di ${job.company}. Saya ingin melamar posisi tersebut.`
    : `Hello, I'm interested in the ${job.title} position at ${job.company}. I'd like to apply.`;
}

export function waLink(job: Job, lang: "id" | "en"): string | null {
  if (!job.applyMethods.whatsapp) return null;
  return `https://wa.me/${job.applyMethods.whatsapp}?text=${encodeURIComponent(waMessage(job, lang))}`;
}
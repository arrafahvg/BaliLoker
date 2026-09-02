import type { Job } from "@/types";
import { getLocationBySlug } from "@/data/seed";

// Returns true when a job belongs to a given location (regency or its area).
export function getLocationSlugForJob(slug: string, job: Job): boolean {
  const loc = getLocationBySlug(slug);
  if (!loc) return false;
  return loc.name === job.regency || loc.areas.includes(job.area);
}
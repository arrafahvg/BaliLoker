import type { Metadata } from "next";
import AdminDashboardLayout from "../../admin-shell";
import { requireAdmin } from "@/lib/admin-auth";
import { getAdminTestimonials } from "@/lib/repositories/testimonials";
import TestimonialsList from "./TestimonialsList";

export const metadata: Metadata = {
  title: "CMS Testimonials — BaliKerja Admin",
  robots: { index: false, follow: false },
};

export default async function TestimonialsAdminPage() {
  await requireAdmin("cms");
  const testimonials = await getAdminTestimonials();

  return (
    <AdminDashboardLayout>
      <TestimonialsList testimonials={testimonials} />
    </AdminDashboardLayout>
  );
}

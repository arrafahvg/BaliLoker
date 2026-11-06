import React from "react";
import HeroSearch from "@/components/home/HeroSearch";
import FeaturedJobs from "@/components/home/FeaturedJobs";
import LatestJobs from "@/components/home/LatestJobs";
import BrowseByLocation from "@/components/home/BrowseByLocation";
import BrowseByCategory from "@/components/home/BrowseByCategory";
import EmployerCTA from "@/components/home/EmployerCTA";
import TrustSection from "@/components/home/TrustSection";
import HowItWorks from "@/components/home/HowItWorks";
import InstagramCTA from "@/components/home/InstagramCTA";

export default function Home() {
  return (
    <>
      <HeroSearch />
      <FeaturedJobs />
      <LatestJobs />
      <BrowseByLocation />
      <BrowseByCategory />
      <HowItWorks />
      <EmployerCTA />
      <TrustSection />
      <InstagramCTA />
    </>
  );
}
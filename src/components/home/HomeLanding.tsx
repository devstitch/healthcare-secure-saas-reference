import { LandingArchitecture } from "@/components/home/LandingArchitecture";
import { LandingAssurance } from "@/components/home/LandingAssurance";
import { LandingCta } from "@/components/home/LandingCta";
import { LandingFeatures } from "@/components/home/LandingFeatures";
import { LandingFooter } from "@/components/home/LandingFooter";
import { LandingHeader } from "@/components/home/LandingHeader";
import { LandingHero } from "@/components/home/LandingHero";
import { landing } from "@/components/home/landing-styles";

export function HomeLanding() {
  return (
    <div className={landing.shell}>
      <LandingHeader />
      <main className="flex-1">
        <LandingHero />
        <LandingArchitecture />
        <LandingFeatures />
        <LandingAssurance />
        <LandingCta />
      </main>
      <LandingFooter />
    </div>
  );
}

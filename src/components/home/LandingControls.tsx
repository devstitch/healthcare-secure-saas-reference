import { CasePreviewCard } from "@/components/home/CasePreviewCard";
import { landing } from "@/components/home/landing-styles";
import { cn } from "@/lib/utils";

const POINTS = [
  {
    title: "Product thinking before exposure",
    body: "Understand who owns the case, who is assigned, and which fields are sensitive before any UI shows clear text.",
  },
  {
    title: "Server speed, human-readable audit",
    body: "Transitions, reveals, downloads, and break-glass write durable events an ADMIN can filter and review.",
  },
  {
    title: "Architecture proportional to risk",
    body: "Cookie sessions, no tokens in storage, CSP without third-party fonts or images on this page, and fail-closed reveals.",
  },
  {
    title: "Full-stack ownership of the control plane",
    body: "One Next.js app for UI and API, Zod at the boundary, Prisma for data, MinIO for documents — all behind withApi().",
  },
] as const;

export function LandingControls() {
  return (
    <section
      className={cn(landing.gutter, landing.section, "bg-[var(--sf-surface)]")}
      aria-labelledby="controls-heading"
    >
      <div className={cn(landing.max, "grid grid-cols-1 items-start gap-10 lg:grid-cols-12")}>
        <div className="lg:col-span-6">
          <h2 id="controls-heading" className={landing.h2}>
            Built for teams that need judgment, not just forms.
          </h2>
          <p className={cn(landing.muted, "mt-3 mb-8 text-base leading-relaxed")}>
            SecureFlow is a reference portal: every security control has an automated test that fails
            if the control is removed.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {POINTS.map((point) => (
              <div key={point.title} className={cn(landing.panel, "bg-white p-4")}>
                <h3
                  className={cn(
                    landing.display,
                    "mb-2 text-[15px] font-semibold tracking-tight text-[var(--sf-ink)]",
                  )}
                >
                  {point.title}
                </h3>
                <p className={cn(landing.muted, "text-sm leading-relaxed")}>{point.body}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-6">
          <CasePreviewCard />
        </div>
      </div>
    </section>
  );
}

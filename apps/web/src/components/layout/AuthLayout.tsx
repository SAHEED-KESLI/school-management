import { useRef } from "react";
import { Outlet } from "react-router-dom";
import { CreditCard, FileCheck2, LockKeyhole, ShieldCheck, Users } from "lucide-react";
import { BrandMark } from "./Brand";
import { EASE_ENTER, PageTransition, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";

const features = [
  {
    icon: Users,
    title: "Live Attendance & Timetables",
    description: "Instant roll-call updates and daily class schedules.",
  },
  {
    icon: FileCheck2,
    title: "Verified Term Report Cards",
    description: "Private academic records and downloadable PDF results.",
  },
  {
    icon: CreditCard,
    title: "Direct Paystack Fee Settlement",
    description: "Instant Naira receipts and clear invoice history.",
  },
];

/** Split-screen auth shell: calm navy brand panel on desktop, single column on mobile. */
export function AuthLayout() {
  const asideRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const aside = asideRef.current;
      if (!aside) return;
      const blocks = Array.from(aside.children).filter((el) => !el.classList.contains("pointer-events-none"));
      gsap.fromTo(
        blocks,
        { autoAlpha: 0, y: 20 },
        { autoAlpha: 1, y: 0, duration: 0.6, ease: EASE_ENTER, stagger: 0.12, clearProps: "all" },
      );
    },
    { scope: asideRef },
  );

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <aside
        ref={asideRef}
        className="relative hidden overflow-hidden bg-navy px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-14"
      >
        <div className="pointer-events-none absolute -right-24 top-24 size-80 rounded-full border border-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 size-72 rounded-full border border-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute right-16 top-52 size-2.5 rounded-full bg-emerald" aria-hidden="true" />

        <div className="relative">
          <BrandMark tone="dark" subtitle="Victoria Island, Lagos" />
        </div>

        <div className="relative max-w-md">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-emerald">Lighthouse Schools</p>
          <h1 className="mt-3 text-[34px] font-bold leading-[1.15] tracking-[-0.025em] text-white xl:text-[38px]">
            One calm workspace for every school day.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            Built for Lighthouse parents, students, teachers, and administrators — fast even on low-data connections.
          </p>

          <ul className="mt-8 space-y-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald" aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{feature.title}</p>
                    <p className="mt-0.5 text-[13px] leading-snug text-white/60">{feature.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative flex items-center gap-2 text-[12px] font-medium text-white/55">
          <ShieldCheck className="size-4 text-emerald" aria-hidden="true" />
          256-bit SSL encrypted · Lagos Academic Portal
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:hidden">
          <BrandMark tone="light" subtitle="Victoria Island, Lagos" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            <ShieldCheck className="size-3.5 text-emerald" aria-hidden="true" />
            Secure portal
          </span>
        </div>

        <main className="flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6 lg:px-10 lg:py-10">
          <div className="w-full max-w-md">
            <PageTransition>
              <Outlet />
            </PageTransition>
          </div>
        </main>

        <footer className="hidden items-center justify-center gap-1.5 px-6 pb-6 text-center text-[12px] text-muted-foreground lg:flex">
          <LockKeyhole className="size-3.5" aria-hidden="true" />
          Protected by 256-bit SSL · Lighthouse Schools, Lagos, Nigeria
        </footer>
      </div>
    </div>
  );
}
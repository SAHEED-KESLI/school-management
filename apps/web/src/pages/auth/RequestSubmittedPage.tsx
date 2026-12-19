import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function RequestSubmittedPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const schoolName = searchParams.get("school") || "your school";

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-emerald-soft text-[#047857]" aria-hidden="true">
            <CheckCircle2 className="size-7" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-navy sm:text-[24px]">Request submitted</h1>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            We&apos;ve sent your enrollment request to <span className="font-semibold text-navy">{schoolName}</span>. A school admin will review it and email you when approved.
          </p>
          <Button asChild size="lg" className="mt-5 w-full">
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground lg:hidden">
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        Protected by 256-bit SSL · Low-data mode active
      </p>
    </div>
  );
}

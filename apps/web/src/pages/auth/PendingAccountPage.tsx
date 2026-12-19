import { Link } from "react-router-dom";
import { Clock, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PendingAccountPageProps {
  role?: string | null;
  schoolName?: string | null;
}

export default function PendingAccountPage({ role, schoolName }: PendingAccountPageProps) {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-amber-soft text-warning-foreground" aria-hidden="true">
            <Clock className="size-7" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-navy sm:text-[24px]">Account pending approval</h1>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Your <span className="font-semibold text-navy">{role ? role.charAt(0).toUpperCase() + role.slice(1) : "account"}</span> account at{" "}
            <span className="font-semibold text-navy">{schoolName || "your school"}</span> has been created and is awaiting approval from a school admin. You&apos;ll receive an email once approved.
          </p>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Having questions?{" "}
            <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
              Contact your school admin
            </Link>
          </p>
        </div>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground lg:hidden">
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        Protected by 256-bit SSL · Low-data mode active
      </p>
    </div>
  );
}

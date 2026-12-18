import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/layout/Brand";
import { useAuth, homePathForRole } from "@/app/auth-context";

export default function NotFoundPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isLoggedIn = Boolean(user);
  const homePath = isLoggedIn ? homePathForRole(user?.role) : "/login";

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <BrandMark tone="light" subtitle="Victoria Island, Lagos" />
        </div>
        <div className="animate-surface-enter rounded-2xl border border-border bg-white p-6 text-center shadow-[var(--shadow-card)] sm:p-8">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-navy-soft text-navy" aria-hidden="true">
            <SearchX className="size-7" />
          </span>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Error 404</p>
          <h1 className="mt-1 text-[24px] font-bold tracking-[-0.02em] text-navy">Page not found</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            The page you are looking for does not exist or has been moved.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link to={homePath}>{isLoggedIn ? "Return to Portal" : "Go to Sign In"}</Link>
            </Button>
            <Button type="button" variant="outline" size="lg" className="w-full sm:w-auto" onClick={() => navigate(-1)}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              Go Back
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

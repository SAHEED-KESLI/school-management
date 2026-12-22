import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { acceptInvitationRequest, getInvitationRequest } from "@/api/auth";

const acceptSchema = z.object({
  password: z.string().min(1, "Password is required.").min(8, "Password must be at least 8 characters."),
  confirmPassword: z.string().min(1, "Confirm your password."),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

type AcceptValues = z.infer<typeof acceptSchema>;

export default function InviteAcceptancePage() {
  const navigate = useNavigate();
  const { token } = useParams<{ token: string }>();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [loadingInvite, setLoadingInvite] = useState(true);

  useEffect(() => {
    let mounted = true;
    if (!token) {
      setServerError("This invitation link is missing its token. Contact your school admin for a new link.");
      setLoadingInvite(false);
      return;
    }
    getInvitationRequest(token)
      .then((invite) => {
        if (mounted) setInviteEmail(invite.email);
      })
      .catch((error) => {
        if (mounted) {
          setServerError(
            error instanceof Error
              ? error.message
              : "This invitation is invalid or has expired. Contact your school admin for a new link.",
          );
        }
      })
      .finally(() => {
        if (mounted) setLoadingInvite(false);
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting: formIsSubmitting },
  } = useForm<AcceptValues>({
    resolver: zodResolver(acceptSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: AcceptValues) => {
    setServerError(null);
    if (!token) {
      setServerError("This invitation link is missing its token. Contact your school admin for a new link.");
      return;
    }
    setIsSubmitting(true);
    try {
      await acceptInvitationRequest(token, { password: values.password });
      const email = inviteEmail || "";
      navigate(email ? `/login?email=${encodeURIComponent(email)}` : "/login", {
        state: { from: "/invite-success" },
      });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "This invitation is invalid or has expired. Contact your school admin for a new link.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]" aria-hidden="true">
            <User className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Accept invitation</p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">Set your password</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              You&apos;ve been invited to join a Lighthouse school. Create a password to complete your account.
            </p>
          </div>
        </div>

        {serverError ? (
          <Alert variant="destructive" className="mb-4">
            <LockKeyhole aria-hidden="true" />
            <div>
              <AlertTitle>This invitation is invalid or has expired</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="invite-email"
                type="email"
                autoComplete="email"
                placeholder={loadingInvite ? "Loading invitation…" : "you@lighthouse.ng"}
                readOnly
                value={inviteEmail}
                className="pl-9 bg-muted/50 text-foreground"
                aria-label="Invitation email (read-only)"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-password">Create a password</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="invite-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Create a password"
                className="pl-9 pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "invite-password-error" : undefined}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="transition-state absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
            {errors.password ? (
              <p id="invite-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-confirm-password">Confirm password</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="invite-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Confirm your password"
                className="pl-9 pr-12"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? "invite-confirm-password-error" : undefined}
                {...register("confirmPassword")}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((value) => !value)}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                aria-pressed={showConfirmPassword}
                className="transition-state absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showConfirmPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
            {errors.confirmPassword ? (
              <p id="invite-confirm-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting || formIsSubmitting}>
            {isSubmitting || formIsSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Setting up…
              </>
            ) : (
              <>
                Set password & sign in
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Having trouble?{" "}
          <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Contact your school admin
          </Link>
        </p>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground lg:hidden">
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        Protected by 256-bit SSL · Low-data mode active
      </p>
    </div>
  );
}

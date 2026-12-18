import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  MailCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { forgotPasswordRequest, resetPasswordRequest } from "@/api/auth";
import { useToast } from "@/hooks/use-toast";

const requestSchema = z.object({
  email: z.string().trim().min(1, "Email address is required.").email("Enter a valid email address."),
});

const resetSchema = z
  .object({
    otp: z
      .string()
      .trim()
      .min(1, "Enter the 6-digit verification code.")
      .regex(/^\d{6}$/, "The verification code must be exactly 6 digits."),
    password: z.string().min(8, "Password must be at least 8 characters long."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type RequestValues = z.infer<typeof requestSchema>;
type ResetValues = z.infer<typeof resetSchema>;
type Step = "request" | "reset" | "success";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [requestError, setRequestError] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [codeResent, setCodeResent] = useState(false);
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const requestForm = useForm<RequestValues>({
    resolver: zodResolver(requestSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { email: "" },
  });

  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { otp: "", password: "", confirmPassword: "" },
  });

  const onRequest = async (values: RequestValues) => {
    setRequestError(null);
    try {
      const result = await forgotPasswordRequest(values.email);
      setEmail(result.email);
      setCodeResent(false);
      setStep("reset");
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Could not send the verification code. Please try again.");
    }
  };

  const onReset = async (values: ResetValues) => {
    setResetError(null);
    try {
      await resetPasswordRequest({ email, otp: values.otp, password: values.password });
      setStep("success");
    } catch (error) {
      setResetError(error instanceof Error ? error.message : "Could not update your password. Please try again.");
    }
  };

  const handleResend = async () => {
    setResending(true);
    setSubmitError(null);
    try {
      await forgotPasswordRequest(email);
      setCodeResent(true);
      toast({ title: "Verification code resent", description: `We sent a new 6-digit code to ${email}.`, variant: "info" });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Could not resend the code. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const requestSubmitting = requestForm.formState.isSubmitting;
  const resetSubmitting = resetForm.formState.isSubmitting;

  return (
    <div className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
      <Link
        to="/login"
        className="transition-state mb-5 inline-flex min-h-11 items-center gap-1.5 rounded-md text-[13px] font-semibold text-muted-foreground outline-none hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to Sign In
      </Link>

      {step === "request" ? (
        <>
          <div className="mb-5 flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]" aria-hidden="true">
              <KeyRound className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Account Recovery</p>
              <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">
                Reset your password
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Enter your school or parent email address. We will send a 6-digit verification code.
              </p>
            </div>
          </div>

          {requestError ? (
            <Alert variant="destructive" className="mb-4">
              <Mail aria-hidden="true" />
              <AlertDescription>{requestError}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={requestForm.handleSubmit(onRequest)} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="reset-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@lighthouse.ng"
                  className="pl-9"
                  aria-invalid={Boolean(requestForm.formState.errors.email)}
                  aria-describedby={requestForm.formState.errors.email ? "reset-email-error" : undefined}
                  {...requestForm.register("email")}
                />
              </div>
              {requestForm.formState.errors.email ? (
                <p id="reset-email-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {requestForm.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={requestSubmitting}>
              {requestSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Sending code...
                </>
              ) : (
                <>
                  <MailCheck className="size-4" aria-hidden="true" />
                  Send Verification Code
                </>
              )}
            </Button>
          </form>
        </>
      ) : null}

      {step === "reset" ? (
        <>
          <div className="mb-5 flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]" aria-hidden="true">
              <LockKeyhole className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Step 2 of 2</p>
              <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">
                Create new password
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Enter the 6-digit code sent to <span className="font-semibold text-navy">{email}</span> and choose a strong password.
              </p>
            </div>
          </div>

          {codeResent ? (
            <Alert variant="info" className="mb-4">
              <MailCheck aria-hidden="true" />
              <AlertDescription>Verification code resent. Check your inbox for the new 6-digit code.</AlertDescription>
            </Alert>
          ) : null}

          {resetError ? (
            <Alert variant="destructive" className="mb-4">
              <LockKeyhole aria-hidden="true" />
              <AlertDescription>{resetError}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={resetForm.handleSubmit(onReset)} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="reset-otp">6-digit verification code</Label>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="transition-state inline-flex min-h-11 items-center rounded-sm text-[12px] font-semibold text-primary underline-offset-4 hover:underline disabled:opacity-60"
                >
                  {resending ? "Resending..." : "Resend code"}
                </button>
              </div>
              <Input
                id="reset-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                className="tracking-[0.35em] tabular-nums placeholder:tracking-normal"
                aria-invalid={Boolean(resetForm.formState.errors.otp)}
                aria-describedby={resetForm.formState.errors.otp ? "reset-otp-error" : undefined}
                {...resetForm.register("otp", {
                  onChange: (event) => {
                    event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
                  },
                })}
              />
              {resetForm.formState.errors.otp ? (
                <p id="reset-otp-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {resetForm.formState.errors.otp.message}
                </p>
              ) : (
                <p className="text-[12px] text-muted-foreground">In mock mode any 6 digits work (e.g. 123456).</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-password">New password</Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className="pl-9 pr-12"
                  aria-invalid={Boolean(resetForm.formState.errors.password)}
                  aria-describedby={resetForm.formState.errors.password ? "reset-password-error" : undefined}
                  {...resetForm.register("password")}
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
              {resetForm.formState.errors.password ? (
                <p id="reset-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {resetForm.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-confirm">Confirm new password</Label>
              <Input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                aria-invalid={Boolean(resetForm.formState.errors.confirmPassword)}
                aria-describedby={resetForm.formState.errors.confirmPassword ? "reset-confirm-error" : undefined}
                {...resetForm.register("confirmPassword")}
              />
              {resetForm.formState.errors.confirmPassword ? (
                <p id="reset-confirm-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {resetForm.formState.errors.confirmPassword.message}
                </p>
              ) : null}
            </div>

            {submitError ? (
              <Alert variant="destructive">
                <LockKeyhole aria-hidden="true" />
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={resetSubmitting}>
              {resetSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Updating password...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </>
      ) : null}

      {step === "success" ? (
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-emerald-soft text-[#047857]" aria-hidden="true">
            <CheckCircle2 className="size-7" />
          </span>
          <h1 className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-navy">Password Updated</h1>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Your Lighthouse Schools account is ready. Sign in with your new password.
          </p>
          <Button asChild size="lg" className="mt-5 w-full">
            <Link to="/login">Return to Sign In</Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

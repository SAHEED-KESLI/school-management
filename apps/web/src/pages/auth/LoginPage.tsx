import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAuth, homePathForRole } from "@/app/auth-context";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email address is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").min(8, "Password must be at least 8 characters."),
});

type LoginValues = z.infer<typeof loginSchema>;

// // TODO: Replace with real API - Phase Backend (demo credentials for mock mode only)
const demoAccounts = [
  { label: "Admin", email: "admin@lighthouse.ng" },
  { label: "Teacher", email: "teacher@lighthouse.ng" },
  { label: "Parent", email: "parent@lighthouse.ng" },
  { label: "Student", email: "student@lighthouse.ng" },
];

export default function LoginPage() {
  const { login, user, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { email: "", password: "" },
  });

  if (user && token) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      const loggedIn = await login(values.email, values.password);
      if (loggedIn.status === "pending") {
        navigate("/pending-account", { replace: true });
        return;
      }
      const from = (location.state as { from?: string } | null)?.from;
      const canResume = from && from.startsWith(`/${loggedIn.role}/`);
      navigate(canResume && from ? from : homePathForRole(loggedIn.role), { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to sign in right now. Please try again.");
    }
  };

  const fillDemo = (email: string) => {
    setServerError(null);
    setValue("email", email, { shouldValidate: true, shouldDirty: true });
    setValue("password", "password123", { shouldValidate: true, shouldDirty: true });
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]" aria-hidden="true">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Secure Portal Access</p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">Welcome back</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Sign in with your Lighthouse email to open your dashboard.
            </p>
          </div>
        </div>

        {serverError ? (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle aria-hidden="true" />
            <div>
              <AlertTitle>Incorrect email or password</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="login-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@lighthouse.ng"
                className="pl-9"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                {...register("email")}
              />
            </div>
            {errors.email ? (
              <p id="login-email-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                to="/forgot-password"
                className="transition-state inline-flex min-h-11 items-center rounded-sm text-[12px] font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pl-9 pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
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
              <p id="login-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-background/70 px-3 py-1.5">
            <Label htmlFor="keep-signed-in" className="cursor-pointer py-2 text-[13px] font-medium text-foreground">
              Keep me signed in on this device
            </Label>
            <Switch
              id="keep-signed-in"
              checked={keepSignedIn}
              onCheckedChange={setKeepSignedIn}
              aria-label="Keep me signed in on this device"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              <>
                Sign in to Lighthouse
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Trouble signing in?{" "}
          <Link to="/forgot-password" className="font-semibold text-primary underline-offset-4 hover:underline">
            Reset access
          </Link>
        </p>
        <p className="mt-2 text-center text-[13px] text-muted-foreground">
          Don't have an account?{" "}
          <Link to="/signup" className="font-semibold text-primary underline-offset-4 hover:underline">
            Create account
          </Link>
        </p>
      </section>

      <section className="rounded-2xl border border-dashed border-border bg-white/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <p className="text-[12px] font-semibold text-navy">Demo accounts</p>
          <p className="text-[11px] text-muted-foreground">
            Password: <span className="font-semibold text-navy">password123</span>
          </p>
        </div>
        <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
          Tap a role to fill the form. Any email works; the role comes from the email prefix.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {demoAccounts.map((account) => (
            <Button
              key={account.label}
              type="button"
              variant="outline"
              size="sm"
              className="w-full text-[12px]"
              onClick={() => fillDemo(account.email)}
            >
              {account.label}
            </Button>
          ))}
        </div>
      </section>

      <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground lg:hidden">
        <LockKeyhole className="size-3.5" aria-hidden="true" />
        Protected by 256-bit SSL · Low-data mode active
      </p>
    </div>
  );
}

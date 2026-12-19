import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  CheckCircle2,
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
import { cn } from "@/lib/utils";
import { registerRequest } from "@/api/auth";

const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required.").min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().min(1, "Email address is required.").email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").min(8, "Password must be at least 8 characters."),
  confirmPassword: z.string().min(1, "Confirm your password."),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

type SignupValues = z.infer<typeof signupSchema>;

const roleOptions = [
  { value: "parent", label: "Parent" },
  { value: "student", label: "Student" },
];

export default function SignupPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<"parent" | "student">("parent");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: SignupValues) => {
    setServerError(null);
    try {
      await registerRequest({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
        role: selectedRole,
      });
      navigate(`/login?email=${encodeURIComponent(values.email)}`);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "We couldn't create your account. Try again.");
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Create your account</p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">Join Lighthouse Schools</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Create your account to access attendance, results, fees, and timetables.
            </p>
          </div>
        </div>

        {serverError ? (
          <Alert variant="destructive" className="mb-4">
            <LockKeyhole aria-hidden="true" />
            <div>
              <AlertTitle>We couldn't create your account</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="signup-full-name">Full name</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="signup-full-name"
                type="text"
                autoComplete="name"
                placeholder="Adebayo Balogun"
                className="pl-9"
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? "signup-full-name-error" : undefined}
                {...register("fullName")}
              />
            </div>
            {errors.fullName ? (
              <p id="signup-full-name-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.fullName.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="signup-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@lighthouse.ng"
                className="pl-9"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "signup-email-error" : undefined}
                {...register("email")}
              />
            </div>
            {errors.email ? (
              <p id="signup-email-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="signup-password">Password</Label>
            </div>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Create a password"
                className="pl-9 pr-12"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "signup-password-error" : undefined}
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
              <p id="signup-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signup-confirm-password">Confirm password</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="signup-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Confirm your password"
                className="pl-9 pr-12"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? "signup-confirm-password-error" : undefined}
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
              <p id="signup-confirm-password-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.confirmPassword.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label className="block text-[13px] font-semibold text-navy">Account type</Label>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Parent and student accounts can be created here. Teacher and admin accounts are set up by a school administrator.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {roleOptions.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  role="radio"
                  aria-pressed={selectedRole === role.value}
                  onClick={() => {
                    setSelectedRole(role.value as "parent" | "student");
                    setValue("email", "", { shouldValidate: true });
                  }}
                  className={cn(
                    "transition-state flex flex-col items-center justify-center rounded-lg border py-2 text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selectedRole === role.value
                      ? "border-emerald bg-emerald-soft text-emeraldDeep"
                      : "border-border text-navy hover:bg-muted/50",
                  )}
                >
                  <span className={cn("size-5", selectedRole === role.value ? "text-emeraldDeep" : "text-muted-foreground")}>
                    {role.value === "parent" ? (
                      <User className="size-5" />
                    ) : (
                      <User className="size-5" />
                    )}
                  </span>
                  <span className="mt-0.5">{role.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-background/70 px-3 py-1.5">
            <Label htmlFor="keep-signed-in" className="cursor-pointer py-2 text-[13px] font-medium text-foreground">
              Keep me signed in on this device
            </Label>
            <input
              id="keep-signed-in"
              type="checkbox"
              checked={keepSignedIn}
              onChange={() => setKeepSignedIn((v) => !v)}
              className="w-4 h-4 rounded border-navy text-navy focus:ring-2 focus:ring-navy"
              aria-label="Keep me signed in on this device"
            />
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Creating account...
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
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

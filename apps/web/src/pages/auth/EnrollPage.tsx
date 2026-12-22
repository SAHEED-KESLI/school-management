import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  GraduationCap,
  Loader2,
  LockKeyhole,
  Mail,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { enrollRequest, listPublicSchoolsRequest } from "@/api/auth";

const enrollSchema = z.object({
  role: z.string().min(1, "Select a role."),
  schoolId: z.string().min(1, "Select a school."),
  email: z.string().trim().min(1, "Email address is required.").email("Enter a valid email address."),
});

type EnrollValues = z.infer<typeof enrollSchema>;

const ROLE_OPTIONS = [
  { value: "parent", label: "Parent", icon: User },
  { value: "student", label: "Student", icon: GraduationCap },
];

export default function EnrollPage() {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting: formIsSubmitting },
  } = useForm<EnrollValues>({
    resolver: zodResolver(enrollSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { role: "", schoolId: "", email: "" },
  });

  useEffect(() => {
    let mounted = true;
    listPublicSchoolsRequest()
      .then((list) => {
        if (mounted) setSchools(list);
      })
      .catch(() => {
        if (mounted) setSchools([]);
      })
      .finally(() => {
        if (mounted) setSchoolsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const onSubmit = async (values: EnrollValues) => {
    setServerError(null);
    setIsSubmitting(true);
    try {
      await enrollRequest({
        role: values.role as "parent" | "student",
        schoolId: values.schoolId,
        email: values.email,
      });
      const schoolName = schools.find((s) => s.id === values.schoolId)?.name ?? values.schoolId;
      navigate(`/enroll/submitted?email=${encodeURIComponent(values.email)}&school=${encodeURIComponent(schoolName)}`);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "We couldn't send your request. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]" aria-hidden="true">
            <Mail className="size-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#047857]">Join your school</p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[24px]">Request access</h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Create an account as a parent or student. Your school admin must approve your request before you can sign in.
            </p>
          </div>
        </div>

        {serverError ? (
          <Alert variant="destructive" className="mb-4">
            <LockKeyhole aria-hidden="true" />
            <div>
              <AlertTitle>We couldn't send your request</AlertTitle>
              <AlertDescription>{serverError}</AlertDescription>
            </div>
          </Alert>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="enroll-role">I am a</Label>
            <div className="relative">
              <Select onValueChange={(value) => setValue("role", value, { shouldValidate: true })}>
                <SelectTrigger className="pl-9">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true">
                <GraduationCap className="size-4" />
              </div>
            </div>
            {errors.role ? (
              <p id="enroll-role-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.role.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="enroll-school">Select your school</Label>
            <div className="relative">
              <Select
                onValueChange={(value) => setValue("schoolId", value, { shouldValidate: true })}
                disabled={schoolsLoading}
              >
                <SelectTrigger className="pl-9">
                  <SelectValue placeholder="Select a school" />
                </SelectTrigger>
                <SelectContent>
                  {schools.map((school) => (
                    <SelectItem key={school.id} value={school.id}>
                      {school.name}
                    </SelectItem>
                  ))}
                  {schoolsLoading && <SelectItem disabled value="__loading__">Loading schools…</SelectItem>}
                  {schools.length === 0 && !schoolsLoading && <SelectItem disabled value="__none__">No schools available</SelectItem>}
                </SelectContent>
              </Select>
              <div className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true">
                <Mail className="size-4" />
              </div>
            </div>
            {errors.schoolId ? (
              <p id="enroll-school-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.schoolId.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="enroll-email">Email address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="enroll-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@lighthouse.ng"
                className="pl-9"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "enroll-email-error" : undefined}
                {...register("email")}
              />
            </div>
            {errors.email ? (
              <p id="enroll-email-error" role="alert" className="text-[12px] font-medium text-destructive">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting || formIsSubmitting || schoolsLoading}>
            {isSubmitting || formIsSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Requesting…
              </>
            ) : (
              <>
                Request access
                <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Already have an invitation?{" "}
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

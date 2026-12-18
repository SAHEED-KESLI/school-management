import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { PageSkeleton } from "@/components/features/PageSkeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { mockApi } from "@/lib/mock";
import { honorificName } from "@/lib/portal";
import { cn, formatNaira } from "@/lib/utils";

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const teacherId = user?.teacherId ?? "t-okafor";

  const dashboardQuery = useQuery({
    queryKey: ["teacher-dashboard"],
    queryFn: () => mockApi.getTeacherDashboard(),
  });

  // Salary is fetched on demand for the signed-in teacher only — never from list endpoints.
  const [salary, setSalary] = useState<number | null>(null);
  const [salaryVisible, setSalaryVisible] = useState(false);

  const salaryMutation = useMutation({
    mutationFn: () => mockApi.getOwnSalary(teacherId),
    onSuccess: (data) => {
      setSalary(data.salary);
      setSalaryVisible(true);
    },
    onError: (error) => {
      toast({
        title: "Could not load salary",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const handleToggleSalary = () => {
    if (salary !== null) {
      setSalaryVisible((visible) => !visible);
      return;
    }
    salaryMutation.mutate();
  };

  if (dashboardQuery.isLoading) {
    return <PageSkeleton cards={2} />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            Teacher Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Your classes, timetable and private payroll at a glance.</p>
        </header>
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load your dashboard</AlertTitle>
              <AlertDescription>Check your connection and try again.</AlertDescription>
            </div>
            <Button variant="outline" onClick={() => dashboardQuery.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const { teacher, todayClasses } = dashboardQuery.data;
  const greetingName = honorificName(user?.name ?? teacher.name);
  const classTeacherOf = teacher.classTeacherOf ?? "JSS 2A";
  const salaryShown = salaryVisible && salary !== null;

  const quickActions = [
    {
      to: "/teacher/attendance",
      label: "Mark Attendance",
      caption: `${classTeacherOf} register`,
      icon: ClipboardCheck,
      tileClass: "bg-emerald-soft text-[#047857]",
    },
    {
      to: "/teacher/grades",
      label: "Enter Scores",
      caption: "CA 1, CA 2 & Exam",
      icon: GraduationCap,
      tileClass: "bg-navy-soft text-navy",
    },
  ] as const;

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            Good morning, {greetingName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Class Teacher • {classTeacherOf}</p>
        </div>
        <Badge variant="navy" className="w-fit px-3 py-1 text-[12px]">
          <CalendarDays aria-hidden="true" />
          Friday, 18 Dec 2026
        </Badge>
      </header>

      {/* Quick actions */}
      <section className="grid grid-cols-2 gap-3" aria-label="Quick actions">
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="transition-state group flex min-h-[104px] flex-col justify-between gap-3 rounded-2xl border border-border bg-white p-4 text-left shadow-[var(--shadow-card)] outline-none hover:border-emerald/45 hover:shadow-[var(--shadow-raised)] focus-visible:ring-2 focus-visible:ring-ring sm:min-h-[88px] sm:flex-row sm:items-center sm:gap-4 sm:p-5"
          >
            <span className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl",
                  action.tileClass,
                )}
                aria-hidden="true"
              >
                <action.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug text-navy sm:text-[15px]">
                  {action.label}
                </span>
                <span className="mt-0.5 hidden text-[12px] text-muted-foreground sm:block">{action.caption}</span>
              </span>
            </span>
            <ArrowRight
              className="size-4 shrink-0 self-end text-muted-foreground transition-transform duration-[120ms] group-hover:translate-x-0.5 group-hover:text-navy sm:self-center"
              aria-hidden="true"
            />
          </Link>
        ))}
      </section>

      {/* Today's classes */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
            <CalendarDays className="size-[18px] text-[#047857]" aria-hidden="true" />
            Today&apos;s Classes (Friday)
          </h2>
          <Link
            to="/teacher/schedule"
            className="transition-state inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-[13px] font-semibold text-primary outline-none hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
          >
            Full timetable
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {todayClasses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center text-[13px] text-muted-foreground">
            No classes scheduled for today.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {todayClasses.map((cls) => (
              <li
                key={cls.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-navy-soft text-navy"
                    aria-hidden="true"
                  >
                    <BookOpen className="size-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy">
                      {cls.className} - {cls.subject}
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                      {cls.time} • {cls.room}
                    </p>
                  </div>
                </div>
                <Badge variant={cls.state === "Done" ? "success" : "warning"}>{cls.state}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Private profile & salary */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
              <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              My Profile &amp; Salary (Private)
            </p>
            <p className="mt-2.5 text-[12px] font-medium text-muted-foreground">Monthly Net Pay</p>
            <p
              className="mt-0.5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-navy tabular-nums"
              aria-live="polite"
            >
              {salaryShown ? formatNaira(salary) : "₦••••••"}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleToggleSalary}
            disabled={salaryMutation.isPending}
            aria-pressed={salaryVisible}
            aria-label={salaryShown ? "Hide monthly salary" : "Show monthly salary"}
            className="shrink-0"
          >
            {salaryMutation.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading...
              </>
            ) : salaryShown ? (
              <>
                <EyeOff className="size-4" aria-hidden="true" />
                Hide
              </>
            ) : (
              <>
                <Eye className="size-4" aria-hidden="true" />
                Show
              </>
            )}
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
            Only visible to you and School Admin.
          </p>
          <p className="text-[12px] text-muted-foreground">
            {teacher.name} • {teacher.primarySubject}
          </p>
        </div>
      </Card>
    </div>
  );
}

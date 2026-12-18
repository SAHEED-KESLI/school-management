import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { StatCard } from "@/components/features/StatCard";
import { PageSkeleton, ListSkeleton } from "@/components/features/PageSkeleton";
import { EmptyState } from "@/components/features/EmptyState";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { mockApi } from "@/lib/mock";
import { downloadStudentReportCard, formatAverage, honorificName, periodStartLabel } from "@/lib/portal";
import type { TimetableSlot } from "@/types";

const FALLBACK_TEACHER_NAMES: Record<string, string> = {
  "t-okafor": "Mrs. Okafor",
  "t-musa": "Mr. Musa",
  "t-adewale": "Ms. Adewale",
  "t-uche": "Mr. Uche",
  "t-onyeka": "Mrs. Onyeka",
};

const PERIOD_END: Record<number, string> = {
  1: "08:45 AM",
  2: "09:45 AM",
  3: "10:45 AM",
  4: "11:45 AM",
};

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const studentId = user?.studentId ?? "s-chinedu";

  const portalQuery = useQuery({
    queryKey: ["student-portal", studentId],
    queryFn: () => mockApi.getStudentPortal(studentId),
  });

  const portal = portalQuery.data;

  const timetableQuery = useQuery({
    queryKey: ["class-timetable", portal?.className],
    queryFn: () => mockApi.getClassTimetable(portal!.className),
    enabled: Boolean(portal?.className),
  });

  const teachersQuery = useQuery({
    queryKey: ["teachers"],
    queryFn: () => mockApi.listTeachers(),
  });

  const teacherNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const teacher of teachersQuery.data ?? []) {
      map.set(teacher.id, honorificName(teacher.name));
    }
    return map;
  }, [teachersQuery.data]);

  const todaySlots = useMemo<TimetableSlot[]>(() => {
    return [...(timetableQuery.data ?? [])]
      .filter((slot) => slot.day === "Fri")
      .sort((a, b) => a.period - b.period);
  }, [timetableQuery.data]);

  if (portalQuery.isLoading) {
    return <PageSkeleton cards={2} />;
  }

  if (portalQuery.isError || !portal) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            Student Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Your results, attendance and timetable in one place.</p>
        </header>
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load your student portal</AlertTitle>
              <AlertDescription>Check your connection and try again.</AlertDescription>
            </div>
            <Button variant="outline" onClick={() => portalQuery.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const firstName = portal.fullName.trim().split(/\s+/)[0] ?? portal.fullName;
  const teacherLabel = (teacherId: string) =>
    teacherNames.get(teacherId) ?? FALLBACK_TEACHER_NAMES[teacherId] ?? "Teacher";

  const handleDownloadReportCard = () => {
    const fileName = downloadStudentReportCard(portal);
    toast({
      title: "Report card downloaded",
      description: `${fileName} downloaded.`,
    });
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            Hi, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{portal.className} • Student Portal (Read-Only)</p>
        </div>
        <Badge variant="navy" className="w-fit px-3 py-1 text-[12px]">
          <CalendarDays aria-hidden="true" />
          Friday, 18 Dec 2026
        </Badge>
      </header>

      {/* Read-only notice */}
      <Card className="flex items-center gap-3 border-navy/15 bg-navy-soft/50 p-3.5">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-navy"
          aria-hidden="true"
        >
          <UserCheck className="size-[18px]" />
        </span>
        <p className="text-[13px] leading-relaxed text-navy">
          Welcome back, {firstName}. This portal is <span className="font-semibold">read-only</span> — contact your
          class teacher for any corrections.
        </p>
      </Card>

      {/* Stats */}
      <section className="grid gap-3 sm:grid-cols-2" aria-label="Academic summary">
        <StatCard
          label="Attendance Rate"
          value={`${portal.attendanceRate.toFixed(1)}%`}
          hint={`${portal.presentDays} Present`}
          icon={CalendarCheck}
          tone="emerald"
          progress={portal.attendanceRate}
        />
        <StatCard
          label="Term 1 Average"
          value={`${formatAverage(portal.average)}%`}
          hint={`Grade ${portal.grade}`}
          icon={GraduationCap}
          tone="navy"
          progress={portal.average}
        />
      </section>

      {/* Today's timetable */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
            <CalendarDays className="size-[18px] text-[#047857]" aria-hidden="true" />
            Today&apos;s Timetable
          </h2>
          <Link
            to="/student/academics?tab=timetable"
            className="transition-state inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-[13px] font-semibold text-primary outline-none hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
          >
            Full schedule
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {timetableQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : timetableQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <AlertTitle>Could not load today&apos;s timetable</AlertTitle>
                <AlertDescription>Check your connection and try again.</AlertDescription>
              </div>
              <Button variant="outline" size="sm" className="w-fit" onClick={() => timetableQuery.refetch()}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Retry
              </Button>
            </div>
          </Alert>
        ) : todaySlots.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No classes scheduled for today"
            description="Enjoy the rest of your day — your next scheduled periods will appear here."
            className="py-7"
          />
        ) : (
          <ul className="space-y-2.5">
            {todaySlots.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-background/50 p-3.5"
              >
                <div className="flex w-[72px] shrink-0 flex-col items-center justify-center rounded-lg bg-navy px-2 py-2 text-white">
                  <span className="flex items-center gap-1 text-[12px] font-bold leading-none tabular-nums">
                    <Clock className="size-3" aria-hidden="true" />
                    {periodStartLabel(slot.period)}
                  </span>
                  <span className="mt-1 text-[10px] font-medium text-white/70">
                    to {PERIOD_END[slot.period] ?? ""}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-navy">{slot.subject}</p>
                  <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                    Period {slot.period} • {teacherLabel(slot.teacherId)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Report card */}
      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]"
            aria-hidden="true"
          >
            <GraduationCap className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-navy">Term 1 Report Card</h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              Average {formatAverage(portal.average)}% (Grade {portal.grade}) • Published by the school admin
            </p>
          </div>
        </div>
        <Button type="button" onClick={handleDownloadReportCard} className="min-h-11 w-full sm:w-auto">
          <Download className="size-4" aria-hidden="true" />
          View My Report Card
        </Button>
      </Card>
    </div>
  );
}

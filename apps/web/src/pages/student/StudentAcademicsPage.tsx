import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Clock,
  Download,
  GraduationCap,
  Lock,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { PageSkeleton, ListSkeleton } from "@/components/features/PageSkeleton";
import { EmptyState } from "@/components/features/EmptyState";
import { AttendanceCalendar } from "@/components/features/AttendanceCalendar";
import { AttendanceBadge, GradeBadge } from "@/components/features/StatusBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { DAYS, mockApi, PERIODS } from "@/lib/mock";
import { downloadStudentReportCard, formatAverage, formatLongDate, honorificName, periodStartLabel } from "@/lib/portal";
import { cn, initialsOf, ordinal } from "@/lib/utils";

type StudentTab = "timetable" | "results" | "attendance" | "profile";

const VALID_TABS: StudentTab[] = ["timetable", "results", "attendance", "profile"];

function parseTab(value: string | null): StudentTab {
  return VALID_TABS.includes(value as StudentTab) ? (value as StudentTab) : "timetable";
}

const DAY_FULL: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
};

const FALLBACK_TEACHER_NAMES: Record<string, string> = {
  "t-okafor": "Mrs. Okafor",
  "t-musa": "Mr. Musa",
  "t-adewale": "Ms. Adewale",
  "t-uche": "Mr. Uche",
  "t-onyeka": "Mrs. Onyeka",
};

export default function StudentAcademicsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const studentId = user?.studentId ?? "s-chinedu";

  const activeTab = parseTab(searchParams.get("tab"));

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
    for (const teacher of teachersQuery.data ?? []) map.set(teacher.id, honorificName(teacher.name));
    return map;
  }, [teachersQuery.data]);

  const groupedTimetable = useMemo(
    () =>
      DAYS.map((day) => ({
        day,
        label: DAY_FULL[day] ?? day,
        slots: [...(timetableQuery.data ?? [])]
          .filter((slot) => slot.day === day)
          .sort((a, b) => a.period - b.period),
      })),
    [timetableQuery.data],
  );

  const setTab = (next: string) => {
    const tab = parseTab(next);
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        params.set("tab", tab);
        return params;
      },
      { replace: true },
    );
  };

  if (portalQuery.isLoading) {
    return <PageSkeleton cards={2} />;
  }

  if (portalQuery.isError || !portal) {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            My Academics &amp; Profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Your published results, attendance and timetable.</p>
        </header>
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load your academics</AlertTitle>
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

  const teacherLabel = (teacherId: string) =>
    teacherNames.get(teacherId) ?? FALLBACK_TEACHER_NAMES[teacherId] ?? "Teacher";

  const handleDownloadReportCard = () => {
    const fileName = downloadStudentReportCard(portal);
    toast({
      title: "Report card downloaded",
      description: `${fileName} downloaded.`,
    });
  };

  const profileFields = [
    { label: "Full Name", value: portal.fullName },
    { label: "Admission No.", value: portal.admissionNo },
    { label: "Class", value: portal.className },
    { label: "Gender", value: portal.gender },
    { label: "Parent / Guardian", value: portal.parentName },
    { label: "Parent Phone", value: portal.parentPhone },
  ];

  const hasAnySlots = groupedTimetable.some((group) => group.slots.length > 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Academics & Profile"
        description={`${portal.className} • ${portal.admissionNo} • Read-only`}
        backTo="/student/dashboard"
        backLabel="Student Dashboard"
        actions={
          <Badge variant="success" className="min-h-8 px-3">
            <GraduationCap aria-hidden="true" />
            Published
          </Badge>
        }
      />

      <Tabs value={activeTab} onValueChange={setTab} className="gap-4">
        <TabsList className="grid w-full grid-cols-2 gap-1 sm:inline-flex sm:w-auto">
          <TabsTrigger value="timetable">
            <CalendarDays aria-hidden="true" />
            Timetable
          </TabsTrigger>
          <TabsTrigger value="results">
            <BookOpen aria-hidden="true" />
            Results
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <CalendarCheck aria-hidden="true" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="profile">
            <UserRound aria-hidden="true" />
            Profile
          </TabsTrigger>
        </TabsList>

        {/* Timetable */}
        <TabsContent value="timetable" className="space-y-4">
          {timetableQuery.isLoading ? (
            <ListSkeleton rows={4} />
          ) : timetableQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Could not load the timetable</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => timetableQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : !hasAnySlots ? (
            <EmptyState
              icon={CalendarDays}
              title="No timetable published yet"
              description="Your weekly class schedule will appear here once the school admin saves it."
            />
          ) : (
            <>
              <Card className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <h2 className="text-base font-semibold text-navy">{portal.className} Weekly Timetable</h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">
                    Term 1 (2026/2027) • Monday to Friday
                  </p>
                </div>
                <Badge variant="navy">
                  <Clock aria-hidden="true" />
                  {periodStartLabel(1)} – 11:45 AM
                </Badge>
              </Card>

              <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                {groupedTimetable.map((group) => {
                  const isToday = group.day === "Fri";
                  return (
                    <Card
                      key={group.day}
                      className={cn("flex flex-col p-4", isToday && "border-emerald/40 ring-1 ring-emerald/20")}
                    >
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
                        <h3 className="text-sm font-semibold text-navy">{group.label}</h3>
                        <div className="flex items-center gap-1.5">
                          {isToday ? (
                            <Badge variant="success" className="text-[11px]">
                              Today
                            </Badge>
                          ) : null}
                          <Badge variant={group.slots.length > 0 ? "default" : "muted"}>
                            {group.slots.length} {group.slots.length === 1 ? "period" : "periods"}
                          </Badge>
                        </div>
                      </div>

                      {group.slots.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-[12px] text-muted-foreground">
                          No classes scheduled.
                        </p>
                      ) : (
                        <ul className="space-y-2.5">
                          {group.slots.map((slot) => {
                            const period = PERIODS.find((item) => item.index === slot.period);
                            return (
                              <li
                                key={slot.id}
                                className={cn(
                                  "rounded-xl border border-border bg-background/50 p-3",
                                  slot.period === 1 && "border-l-[3px] border-l-emerald",
                                )}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-navy">{slot.subject}</p>
                                    <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                                      {teacherLabel(slot.teacherId)}
                                    </p>
                                  </div>
                                  <Badge variant="muted" className="shrink-0 text-[11px]">
                                    {period?.label ?? `Period ${slot.period}`}
                                  </Badge>
                                </div>
                                <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-navy tabular-nums">
                                  <Clock className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                                  {period?.time ?? periodStartLabel(slot.period)}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </TabsContent>

        {/* Results */}
        <TabsContent value="results" className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-navy">
                    Term 1 Results ({portal.className})
                  </h2>
                  <Badge variant="success">Published</Badge>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold text-navy tabular-nums">
                  Average: {formatAverage(portal.average)}% • Grade {portal.grade}
                </p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  {ordinal(portal.position)} of {portal.classSize} in class • {portal.results.length} subjects •
                  2026/2027 session
                </p>
              </div>
              <Button type="button" onClick={handleDownloadReportCard} className="min-h-11 w-full sm:w-auto">
                <Download className="size-4" aria-hidden="true" />
                Download My Report Card (PDF)
              </Button>
            </div>
          </Card>

          {portal.results.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No results published yet"
              description="Term 1 subject results will appear here once the school admin publishes them."
            />
          ) : (
            <>
              {/* Desktop table */}
              <Card className="hidden overflow-hidden p-0 md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>Subject</TableHead>
                      <TableHead className="text-center">CA 1 (20)</TableHead>
                      <TableHead className="text-center">CA 2 (20)</TableHead>
                      <TableHead className="text-center">Exam (60)</TableHead>
                      <TableHead className="text-center">Total (100)</TableHead>
                      <TableHead className="text-center">Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {portal.results.map((result) => (
                      <TableRow key={result.subject}>
                        <TableCell>
                          <p className="text-[13px] font-semibold text-navy">{result.subject}</p>
                          <p className="text-[12px] text-muted-foreground">{result.teacher}</p>
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{result.ca1}</TableCell>
                        <TableCell className="text-center tabular-nums">{result.ca2}</TableCell>
                        <TableCell className="text-center tabular-nums">{result.exam}</TableCell>
                        <TableCell className="text-center font-bold text-navy tabular-nums">
                          {result.total}%
                        </TableCell>
                        <TableCell className="text-center">
                          <GradeBadge grade={result.grade} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>

              {/* Mobile cards */}
              <ul className="space-y-2.5 md:hidden">
                {portal.results.map((result) => (
                  <li key={result.subject}>
                    <Card className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy">{result.subject}</p>
                          <p className="mt-0.5 truncate text-[12px] text-muted-foreground">{result.teacher}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <p className="text-[17px] font-bold text-navy tabular-nums">{result.total}%</p>
                          <GradeBadge grade={result.grade} />
                        </div>
                      </div>
                      <dl className="mt-3 grid grid-cols-3 gap-2">
                        {[
                          { label: "CA 1 (20)", value: result.ca1 },
                          { label: "CA 2 (20)", value: result.ca2 },
                          { label: "Exam (60)", value: result.exam },
                        ].map((part) => (
                          <div key={part.label} className="rounded-lg border border-border/70 bg-background/50 p-2 text-center">
                            <dt className="text-[11px] font-medium text-muted-foreground">{part.label}</dt>
                            <dd className="mt-0.5 text-sm font-semibold text-navy tabular-nums">{part.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
        </TabsContent>

        {/* Attendance */}
        <TabsContent value="attendance" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: "Attendance Rate",
                value: `${portal.attendanceRate.toFixed(1)}%`,
                tone: "bg-emerald-soft text-[#047857]",
                icon: CalendarCheck,
              },
              {
                label: "Present",
                value: String(portal.presentDays),
                tone: "bg-emerald-soft text-[#047857]",
                icon: CalendarCheck,
              },
              {
                label: "Absent",
                value: String(portal.absentDays),
                tone: "bg-danger-soft text-destructive",
                icon: AlertCircle,
              },
              {
                label: "Late",
                value: String(portal.lateDays),
                tone: "bg-amber-soft text-warning-foreground",
                icon: Clock,
              },
            ].map((stat) => (
              <Card key={stat.label} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12px] font-semibold text-muted-foreground">{stat.label}</p>
                  <span
                    className={cn("flex size-8 items-center justify-center rounded-lg", stat.tone)}
                    aria-hidden="true"
                  >
                    <stat.icon className="size-4" />
                  </span>
                </div>
                <p className="mt-2 text-[22px] font-bold leading-none text-navy tabular-nums">{stat.value}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4 sm:p-5">
              <h2 className="mb-3 text-base font-semibold text-navy">Attendance Calendar</h2>
              <AttendanceCalendar log={portal.attendanceLog} />
            </Card>

            <Card className="p-4 sm:p-5">
              <h2 className="mb-3 text-base font-semibold text-navy">Recent Attendance</h2>
              {portal.attendanceLog.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="No attendance records yet"
                  description="Your daily attendance will appear here once your class teacher submits the register."
                />
              ) : (
                <ul className="divide-y divide-border/70">
                  {portal.attendanceLog.map((entry) => (
                    <li
                      key={`${entry.date}-${entry.status}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-navy">{formatLongDate(entry.date)}</p>
                        {entry.note ? (
                          <p className="mt-0.5 text-[12px] text-muted-foreground">({entry.note})</p>
                        ) : null}
                      </div>
                      <AttendanceBadge status={entry.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </TabsContent>

        {/* Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <Avatar className="size-14 shrink-0">
                  <AvatarFallback className="bg-navy text-[17px] font-bold text-white">
                    {initialsOf(portal.fullName)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h2 className="truncate text-[18px] font-bold leading-tight text-navy">{portal.fullName}</h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {portal.className} • {portal.admissionNo}
                  </p>
                </div>
              </div>
              <Badge variant="navy" className="min-h-8 w-fit px-3">
                <Lock aria-hidden="true" />
                Read-Only
              </Badge>
            </div>

            <div className="mt-5 rounded-xl border border-border bg-background/50">
              <div className="border-b border-border px-4 py-3">
                <h3 className="text-sm font-semibold text-navy">Student Profile (Read-Only)</h3>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Managed by the school admin office. Contact your class teacher to request any change.
                </p>
              </div>
              <dl className="divide-y divide-border/70">
                {profileFields.map((field) => (
                  <div
                    key={field.label}
                    className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <dt className="text-[12px] font-medium text-muted-foreground sm:text-[13px]">{field.label}</dt>
                    <dd className="text-sm font-semibold text-navy sm:text-right">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className="mt-4 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
              Students cannot edit profile, results or attendance records. Corrections are handled by the school
              admin after verification.
            </p>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

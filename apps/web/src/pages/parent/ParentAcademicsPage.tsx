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
  Megaphone,
  RefreshCw,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { PageSkeleton, ListSkeleton } from "@/components/features/PageSkeleton";
import { EmptyState } from "@/components/features/EmptyState";
import { ChildSwitcher } from "@/components/features/ChildSwitcher";
import { AttendanceCalendar } from "@/components/features/AttendanceCalendar";
import { AttendanceBadge, GradeBadge } from "@/components/features/StatusBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useParentChild } from "@/app/parent-child-context";
import { mockApi } from "@/lib/mock";
import { downloadPdf } from "@/lib/pdf";
import { formatAverage, formatLongDate } from "@/lib/portal";
import { cn, formatDate, ordinal } from "@/lib/utils";

type AcademicsTab = "results" | "attendance" | "announcements";

const VALID_TABS: AcademicsTab[] = ["results", "attendance", "announcements"];

function parseTab(value: string | null): AcademicsTab {
  return VALID_TABS.includes(value as AcademicsTab) ? (value as AcademicsTab) : "results";
}

export default function ParentAcademicsPage() {
  const { toast } = useToast();
  const { selectedChild, isLoading } = useParentChild();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = parseTab(searchParams.get("tab"));

  const announcementsQuery = useQuery({
    queryKey: ["announcements"],
    queryFn: () => mockApi.listAnnouncements(),
  });

  const announcements = useMemo(
    () =>
      [...(announcementsQuery.data ?? [])].sort((a, b) => b.sentAt.localeCompare(a.sentAt)),
    [announcementsQuery.data],
  );

  if (isLoading || !selectedChild) {
    return <PageSkeleton cards={3} />;
  }

  const child = selectedChild;
  const nameParts = child.label.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] ?? "Student";
  const lastName = nameParts.slice(1).join(" ") || "Student";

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

  const handleDownloadReportCard = () => {
    const fileName = `${firstName}_${lastName}_Term1_ReportCard.pdf`;
    downloadPdf({
      fileName,
      title: "Term 1 Report Card",
      subtitle: `${child.label} • ${child.className} • ${child.admissionNo}`,
      badge: `Overall Average: ${formatAverage(child.average)}% (${child.grade})`,
      meta: [
        "2026/2027 Academic Session • First Term",
        `Class Position: ${ordinal(child.position)} of ${child.classSize}`,
        `Attendance: ${child.attendanceRate.toFixed(1)}% (${child.presentDays} Present, ${child.absentDays} Absent)`,
      ],
      rows: [
        { label: "Student", value: child.label },
        { label: "Admission No.", value: child.admissionNo },
        { label: "Class", value: child.className },
        { label: "Term", value: "Term 1 (2026/2027)" },
        { label: "Overall Average", value: `${formatAverage(child.average)}% (${child.grade})`, bold: true },
        { label: "Class Position", value: `${ordinal(child.position)} of ${child.classSize}` },
      ],
      tableHeader: ["Subject", "CA (40)", "Exam (60)", "Percent", "Grade"],
      tableRows: child.results.map((result) => [
        result.subject,
        result.ca,
        result.exam,
        `${result.percent}%`,
        result.grade,
      ]),
      footer: [
        "Lighthouse Schools • Victoria Island, Lagos",
        "Official Term 1 report card. Results are published and locked by the School Admin.",
      ],
    });
    toast({
      title: "Report card downloaded",
      description: `${fileName} downloaded.`,
    });
  };

  const latestAttendance = child.attendanceLog;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${firstName}'s Academics`}
        description={`${child.className} • Term 1 (2026/2027)`}
        backTo="/parent/dashboard"
        backLabel="Parent Dashboard"
        actions={<ChildSwitcher compact className="w-full border-border bg-white sm:w-64" />}
      />

      {/* Overall average card */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
              <GraduationCap className="size-4 text-[#047857]" aria-hidden="true" />
              Term 1 Overall Average
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
              <p className="text-[32px] font-bold leading-none tracking-[-0.02em] text-navy tabular-nums">
                {formatAverage(child.average)}%
              </p>
              <Badge variant="success" className="text-[12px]">
                Grade {child.grade}
              </Badge>
              <span className="text-[13px] text-muted-foreground">
                {ordinal(child.position)} of {child.classSize} in class
              </span>
            </div>
            <p className="mt-2 text-[12px] text-muted-foreground">
              {child.results.length} subjects • {child.label} • {child.admissionNo}
            </p>
          </div>
          <Button type="button" onClick={handleDownloadReportCard} className="min-h-11 w-full sm:w-auto">
            <Download className="size-4" aria-hidden="true" />
            Download PDF Report Card
          </Button>
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={setTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="results">
            <BookOpen aria-hidden="true" />
            Results
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <CalendarDays aria-hidden="true" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="announcements">
            <Megaphone aria-hidden="true" />
            Announcements
          </TabsTrigger>
        </TabsList>

        {/* Subject results */}
        <TabsContent value="results" className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy">Subject Results</h2>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Continuous Assessment (40) + Exam (60) = Term total
                </p>
              </div>
              <Badge variant="success">
                <GraduationCap aria-hidden="true" />
                Grade {child.grade}
              </Badge>
            </div>

            {child.results.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No results published yet"
                description="Term 1 subject results will appear here once the school admin publishes them."
              />
            ) : (
              <ul className="space-y-2.5">
                {child.results.map((result) => (
                  <li
                    key={result.subject}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy"
                        aria-hidden="true"
                      >
                        <BookOpen className="size-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{result.subject}</p>
                        <p className="mt-0.5 truncate text-[12px] text-muted-foreground tabular-nums">
                          CA: {result.ca} • Exam: {result.exam}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-bold text-navy tabular-nums">
                        {result.percent}% <span className="font-semibold text-muted-foreground">({result.grade})</span>
                      </span>
                      <GradeBadge grade={result.grade} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>

        {/* Attendance */}
        <TabsContent value="attendance" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: "Attendance Rate",
                value: `${child.attendanceRate.toFixed(1)}%`,
                tone: "bg-emerald-soft text-[#047857]",
                icon: CalendarCheck,
              },
              {
                label: "Present",
                value: String(child.presentDays),
                tone: "bg-emerald-soft text-[#047857]",
                icon: CalendarCheck,
              },
              {
                label: "Absent",
                value: String(child.absentDays),
                tone: "bg-danger-soft text-destructive",
                icon: AlertCircle,
              },
              {
                label: "Late",
                value: String(child.lateDays),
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
              <AttendanceCalendar log={child.attendanceLog} />
            </Card>

            <Card className="p-4 sm:p-5">
              <h2 className="mb-3 text-base font-semibold text-navy">Recent Attendance</h2>
              {latestAttendance.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="No attendance records yet"
                  description="Daily attendance for this child will appear here once the class teacher submits the register."
                />
              ) : (
                <ul className="divide-y divide-border/70">
                  {latestAttendance.map((entry) => (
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

        {/* Announcements */}
        <TabsContent value="announcements" className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
                <Megaphone className="size-[18px] text-[#047857]" aria-hidden="true" />
                School Announcements
              </h2>
              <Badge variant="muted">{announcements.length} notices</Badge>
            </div>

            {announcementsQuery.isLoading ? (
              <ListSkeleton rows={3} />
            ) : announcementsQuery.isError ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <AlertTitle>Could not load announcements</AlertTitle>
                    <AlertDescription>Check your connection and try again.</AlertDescription>
                  </div>
                  <Button variant="outline" size="sm" className="w-fit" onClick={() => announcementsQuery.refetch()}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Retry
                  </Button>
                </div>
              </Alert>
            ) : announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                description="School-wide notices and term updates will appear here."
              />
            ) : (
              <ul className="space-y-3">
                {announcements.map((item) => (
                  <li key={item.id} className="rounded-xl border border-border bg-background/50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                      <Badge variant="navy" className="shrink-0">
                        <Users aria-hidden="true" />
                        {item.audience}
                      </Badge>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
                    <p className="mt-2.5 text-[12px] text-muted-foreground">
                      {formatDate(item.sentAt)} • {item.recipients} recipients
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

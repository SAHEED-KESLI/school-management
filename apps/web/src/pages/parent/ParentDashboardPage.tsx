import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Megaphone,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { PageSkeleton, ListSkeleton } from "@/components/features/PageSkeleton";
import { ChildSwitcher } from "@/components/features/ChildSwitcher";
import { EmptyState } from "@/components/features/EmptyState";
import { AttendanceBadge, FeeStatusBadge, GradeBadge } from "@/components/features/StatusBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/app/auth-context";
import { useParentChild } from "@/app/parent-child-context";
import { mockApi } from "@/lib/mock";
import { formatAverage, honorificName } from "@/lib/portal";
import { formatDate, formatNaira, initialsOf, ordinal } from "@/lib/utils";

export default function ParentDashboardPage() {
  const { user } = useAuth();
  const { selectedChild, isLoading } = useParentChild();

  const announcementsQuery = useQuery({
    queryKey: ["announcements"],
    queryFn: () => mockApi.listAnnouncements(),
  });

  if (isLoading || !selectedChild) {
    return <PageSkeleton cards={2} />;
  }

  const child = selectedChild;
  const greetingName = honorificName(user?.name ?? "Mr. Tunde Balogun");
  const announcements = (announcementsQuery.data ?? []).slice(0, 2);
  const amountDue = child.amountDue;
  const isSettled = child.feeStatus === "Paid" || amountDue <= 0;
  const latestAttendance = child.attendanceLog[0];

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[26px]">
            Welcome, {greetingName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Parent Portal • Term 1</p>
        </div>
        <ChildSwitcher className="w-full lg:w-80" />
      </header>

      {/* Selected child summary */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar className="size-14 shrink-0">
              <AvatarFallback className="bg-navy text-[17px] font-bold text-white">
                {initialsOf(child.label)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-bold leading-tight tracking-[-0.01em] text-navy">
                {child.label}
              </h2>
              <p className="mt-1 truncate text-[13px] text-muted-foreground">
                {child.className} • {child.admissionNo}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" className="min-h-8 gap-1.5 px-3 tabular-nums">
              <CalendarCheck aria-hidden="true" />
              {child.attendanceRate.toFixed(1)}% Attend
            </Badge>
            <Badge variant="navy" className="min-h-8 px-3">
              <GradeBadge grade={child.grade} className="border-0 bg-transparent px-0 py-0 text-[12px]" />
              {formatAverage(child.average)}% Avg
            </Badge>
          </div>
        </div>

        {latestAttendance ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3.5 text-[12px] text-muted-foreground">
            <span className="font-medium text-navy">Latest attendance:</span>
            <span>{formatDate(latestAttendance.date)}</span>
            <AttendanceBadge status={latestAttendance.status} />
            {latestAttendance.note ? <span>• {latestAttendance.note}</span> : null}
          </div>
        ) : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Next payment due */}
        <Card className="flex flex-col justify-between gap-4 p-4 sm:p-5 lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
                <Wallet className="size-4 text-[#047857]" aria-hidden="true" />
                {isSettled ? "Term 1 Fees" : `Next Payment Due (${formatDate(child.dueDate)})`}
              </p>
              <FeeStatusBadge status={child.feeStatus} />
            </div>

            {isSettled ? (
              <div className="mt-3 flex items-start gap-3 rounded-xl border border-emerald/25 bg-emerald-soft/60 p-4">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#047857]" aria-hidden="true" />
                <div>
                  <p className="text-[15px] font-semibold text-[#065f46]">Fees are fully paid</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#065f46]/85">
                    {child.label}&apos;s Term 1 invoice ({child.invoiceId}) is settled. Receipts are available in
                    School Fees.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <p className="mt-3 text-[30px] font-bold leading-none tracking-[-0.02em] text-navy tabular-nums sm:text-[34px]">
                  {formatNaira(amountDue)}
                </p>
                <p className="mt-2 text-[13px] text-muted-foreground">
                  Invoice #{child.invoiceId} • Due by {formatDate(child.dueDate)}
                </p>
                {child.feeStatus === "Overdue" ? (
                  <p className="mt-2 text-[12px] font-medium text-destructive">
                    This invoice is past its due date. Please settle it to avoid disruption.
                  </p>
                ) : null}
              </>
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {isSettled ? (
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link to="/parent/fees">
                  View Receipts &amp; History
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="min-h-11 w-full sm:w-auto">
                <Link to="/parent/fees">
                  Pay {formatNaira(amountDue)} via Paystack
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            )}
            <p className="text-[12px] text-muted-foreground">Secured by Paystack • Verified before marking paid</p>
          </div>
        </Card>

        {/* Results + attendance */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Card className="p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
                <GraduationCap className="size-4 text-[#047857]" aria-hidden="true" />
                Latest Results
              </p>
              <GradeBadge grade={child.grade} />
            </div>
            <p className="mt-2.5 text-[15px] font-semibold text-navy">
              {formatAverage(child.average)}% Avg • {ordinal(child.position)} in Class
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Term 1 • {child.results.length} subjects • {child.classSize} students
            </p>
            <Link
              to="/parent/academics?tab=results"
              className="transition-state mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-primary outline-none hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
            >
              View full report
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>

          <Card className="p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
              <CalendarCheck className="size-4 text-[#047857]" aria-hidden="true" />
              Attendance
            </p>
            <p className="mt-2.5 text-[15px] font-semibold text-navy tabular-nums">
              {child.presentDays} Present • {child.absentDays} Absent
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {child.attendanceRate.toFixed(1)}% attendance rate • {child.lateDays} late
            </p>
            <Link
              to="/parent/academics?tab=attendance"
              className="transition-state mt-3 inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-primary outline-none hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
            >
              Open attendance
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>

      {/* Announcements */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
            <Megaphone className="size-[18px] text-[#047857]" aria-hidden="true" />
            School Announcements
          </h2>
          <Link
            to="/parent/academics?tab=announcements"
            className="transition-state inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-lg px-2 text-[13px] font-semibold text-primary outline-none hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
          >
            See all
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {announcementsQuery.isLoading ? (
          <ListSkeleton rows={2} />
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
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      {formatDate(item.sentAt)} • {item.audience}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

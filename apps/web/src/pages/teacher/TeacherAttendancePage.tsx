import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCheck,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { AttendanceBadge } from "@/components/features/StatusBadge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { mockApi, STUDENT_CLASSES } from "@/lib/mock";
import { cn, formatDate, initialsOf, toDateInputValue } from "@/lib/utils";
import type { AttendanceStatus } from "@/types";

const STATUS_OPTIONS: AttendanceStatus[] = ["Present", "Absent", "Late", "Excused"];

const STATUS_CHIP: Record<AttendanceStatus, string> = {
  Present: "border-emerald/25 bg-emerald-soft text-[#065f46]",
  Absent: "border-destructive/20 bg-danger-soft text-destructive",
  Late: "border-amber/30 bg-amber-soft text-warning-foreground",
  Excused: "border-slate-300 bg-slate-100 text-slate-600",
};

const STATUS_ACTIVE: Record<AttendanceStatus, string> = {
  Present: "border-emerald bg-emerald text-white shadow-sm",
  Absent: "border-destructive bg-destructive text-white shadow-sm",
  Late: "border-amber bg-amber text-[#451a03] shadow-sm",
  Excused: "border-slate-500 bg-slate-500 text-white shadow-sm",
};

const FALLBACK_COUNTS: Record<string, number> = {
  "JSS 1A": 38,
  "JSS 2A": 38,
  SS1A: 34,
};

/** Roster names are "Surname, First" — render initials in first-name order (Bello, Zainab → ZB). */
function rosterInitials(fullName: string): string {
  const [lastPart, firstPart] = fullName.split(",").map((part) => part.trim());
  if (firstPart && lastPart) return initialsOf(`${firstPart} ${lastPart}`);
  return initialsOf(fullName);
}

export default function TeacherAttendancePage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [className, setClassName] = useState("JSS 2A");
  const [date, setDate] = useState(() => toDateInputValue(new Date()));
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [saved, setSaved] = useState<{ className: string; date: string } | null>(null);

  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: () => mockApi.listClasses(),
  });

  const classOptions = useMemo(() => {
    const fromApi = (classesQuery.data ?? []).map((item) => ({ name: item.name, count: item.studentCount }));
    if (fromApi.length > 0) return fromApi;
    return STUDENT_CLASSES.map((name) => ({ name, count: FALLBACK_COUNTS[name] ?? 0 }));
  }, [classesQuery.data]);

  const rosterKey = `${className}|${date}`;

  const rosterQuery = useQuery({
    queryKey: ["attendance", className, date],
    queryFn: () => mockApi.listAttendance(className, date),
    enabled: Boolean(date),
  });

  // Load the saved register into local editable state whenever the roster arrives.
  useEffect(() => {
    if (!rosterQuery.data) return;
    const next: Record<string, AttendanceStatus> = {};
    for (const row of rosterQuery.data) next[row.studentId] = row.status;
    setStatuses(next);
  }, [rosterQuery.data]);

  // Clear the success banner and stale edits when switching class or date.
  useEffect(() => {
    setSaved(null);
    setStatuses({});
  }, [rosterKey]);

  const roster = useMemo(() => rosterQuery.data ?? [], [rosterQuery.data]);

  const counts = useMemo(() => {
    const result: Record<AttendanceStatus, number> = { Present: 0, Absent: 0, Late: 0, Excused: 0 };
    for (const row of roster) {
      const status = statuses[row.studentId] ?? row.status;
      result[status] += 1;
    }
    return result;
  }, [roster, statuses]);

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setStatuses((previous) => ({ ...previous, [studentId]: status }));
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const row of roster) next[row.studentId] = "Present";
    setStatuses(next);
  };

  const submitMutation = useMutation({
    mutationFn: (variables: {
      className: string;
      date: string;
      statuses: Record<string, AttendanceStatus>;
    }) => mockApi.submitAttendance(variables.className, variables.date, variables.statuses),
    onSuccess: (result) => {
      setSaved({ className: result.className, date: result.date });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      toast({
        title: `Attendance saved for ${result.className}`,
        description: `${formatDate(result.date)} • Synced to school register`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not save attendance",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const handleSubmit = () => {
    if (roster.length === 0) return;
    const payload: Record<string, AttendanceStatus> = {};
    for (const row of roster) payload[row.studentId] = statuses[row.studentId] ?? row.status;
    submitMutation.mutate({ className, date, statuses: payload });
  };

  const bannerVisible = Boolean(saved && saved.className === className && saved.date === date);
  const submitting = submitMutation.isPending;
  const canSubmit = roster.length > 0 && !rosterQuery.isLoading && !rosterQuery.isError && !submitting;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Mark Attendance"
        description={`${user?.name ?? "Mrs. Ngozi Okafor"} • Teacher`}
        backTo="/teacher/dashboard"
        backLabel="Teacher Dashboard"
      />

      {bannerVisible && saved ? (
        <Alert variant="success">
          <CheckCircle2 aria-hidden="true" />
          <div className="flex flex-1 items-start justify-between gap-3">
            <div>
              <AlertTitle>Attendance saved for {saved.className}</AlertTitle>
              <AlertDescription>
                {formatDate(saved.date)} • Synced to school register
              </AlertDescription>
            </div>
            <button
              type="button"
              onClick={() => setSaved(null)}
              aria-label="Dismiss confirmation"
              className="transition-state -mr-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-[#065f46] outline-none hover:bg-white/60 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </Alert>
      ) : null}

      {/* Class, date & live totals */}
      <Card className="p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="attendance-class">Class</Label>
            <Select value={className} onValueChange={setClassName}>
              <SelectTrigger id="attendance-class" aria-label="Choose class">
                <SelectValue placeholder="Choose class" />
              </SelectTrigger>
              <SelectContent>
                {classOptions.map((option) => (
                  <SelectItem key={option.name} value={option.name}>
                    {option.name} ({option.count} Students)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="attendance-date">Date</Label>
            <Input
              id="attendance-date"
              type="date"
              value={date}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value);
              }}
              aria-label="Attendance date"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="group"
            aria-label="Attendance totals for the selected register"
            aria-live="polite"
          >
            {STATUS_OPTIONS.map((status) => (
              <div
                key={status}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[12px] font-semibold sm:text-[13px]",
                  STATUS_CHIP[status],
                )}
              >
                <span>{status}:</span>
                <span className="tabular-nums">{counts[status]}</span>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={markAllPresent}
            disabled={roster.length === 0 || rosterQuery.isLoading || submitting}
            className="w-full shrink-0 lg:w-auto"
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            Mark all Present
          </Button>
        </div>
      </Card>

      {/* Roster */}
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-navy">Student Roster</h2>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {className} • {formatDate(date) || "Select a date"}
            </p>
          </div>
          <Badge variant="navy">
            <Users aria-hidden="true" />
            {roster.length} Students
          </Badge>
        </div>

        {rosterQuery.isLoading ? (
          <ListSkeleton rows={5} />
        ) : rosterQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <AlertTitle>Could not load the class roster</AlertTitle>
                <AlertDescription>Check your connection and try again.</AlertDescription>
              </div>
              <Button variant="outline" onClick={() => rosterQuery.refetch()}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Retry
              </Button>
            </div>
          </Alert>
        ) : roster.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students in this class"
            description="Enroll students into this class from the admin portal before taking attendance."
          />
        ) : (
          <ul className="motion-stagger space-y-2.5">
            {roster.map((student) => {
              const current = statuses[student.studentId] ?? student.status;
              return (
                <li key={student.studentId} className="rounded-xl border border-border bg-white p-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] font-semibold text-navy"
                      aria-hidden="true"
                    >
                      {rosterInitials(student.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy">{student.fullName}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{student.admissionNo}</p>
                    </div>
                    <AttendanceBadge status={current} className="hidden sm:inline-flex" />
                  </div>

                  <div
                    className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
                    role="group"
                    aria-label={`Attendance status for ${student.fullName}`}
                  >
                    {STATUS_OPTIONS.map((status) => {
                      const selected = current === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          aria-pressed={selected}
                          disabled={submitting}
                          onClick={() => setStatus(student.studentId, status)}
                          className={cn(
                            "transition-state inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                            selected
                              ? STATUS_ACTIVE[status]
                              : "border-border bg-white text-muted-foreground hover:border-navy/25 hover:bg-muted/50 hover:text-navy",
                          )}
                        >
                          {selected ? <CheckCircle2 className="size-4" aria-hidden="true" /> : null}
                          {status}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 border-t border-border pt-4">
          <Button
            type="button"
            size="lg"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="min-h-12 w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving attendance...
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Submit {className} Attendance
              </>
            )}
          </Button>
          <p className="mt-2 text-center text-[12px] text-muted-foreground">
            Saving syncs the {formatDate(date) || "selected day"}&apos;s register to the school admin dashboard.
          </p>
        </div>
      </Card>
    </div>
  );
}

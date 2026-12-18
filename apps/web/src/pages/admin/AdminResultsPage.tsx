import { Fragment, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  FileText,
  Lock,
  Loader2,
  Plus,
  RefreshCw,
  Save,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { mockApi, DAYS, PERIODS, STUDENT_CLASSES, SUBJECT_OPTIONS } from "@/lib/mock";
import { downloadPdf } from "@/lib/pdf";
import { cn, formatNaira, gradeForScore, ordinal } from "@/lib/utils";
import type { ClassSubmission, DayName, TimetableSlot } from "@/types";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const FULL_DAY: Record<DayName, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
};

function to12Hour(time24: string): string {
  const [hourPart, minutePart] = time24.split(":");
  const hour = Number(hourPart ?? 0);
  const minute = Number(minutePart ?? 0);
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function periodLabel(periodNumber: number): string {
  return PERIODS.find((item) => item.index === periodNumber)?.label ?? `Period ${periodNumber}`;
}

function periodStart(periodNumber: number): string {
  const period = PERIODS.find((item) => item.index === periodNumber);
  const start = period?.time.split(" – ")[0];
  return start ? to12Hour(start) : "";
}

interface ScheduleConflict {
  key: string;
  teacherId: string;
  day: DayName;
  period: number;
  slots: TimetableSlot[];
}

interface ResultsData {
  submissions: ClassSubmission[];
  locked: boolean;
}

/* -------------------------------------------------------------------------- */
/* Slot editor schema                                                         */
/* -------------------------------------------------------------------------- */

const slotSchema = z.object({
  className: z.string().min(1, "Choose a class."),
  day: z.enum(["Mon", "Tue", "Wed", "Thu", "Fri"]),
  period: z.enum(["1", "2", "3", "4"]),
  subject: z.enum(SUBJECT_OPTIONS),
  teacherId: z.string().min(1, "Choose a teacher."),
});

type SlotValues = z.infer<typeof slotSchema>;

const SLOT_DEFAULTS: SlotValues = {
  className: "JSS 2A",
  day: "Mon",
  period: "1",
  subject: "Mathematics",
  teacherId: "t-okafor",
};

type SlotEditorState =
  | { mode: "add"; className: string; day: DayName; period: number }
  | { mode: "edit"; slot: TimetableSlot };

type ResultsTab = "results" | "timetable";

export default function AdminResultsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const resultsQuery = useQuery({ queryKey: ["results"], queryFn: () => mockApi.listResultSubmissions() });
  const timetableQuery = useQuery({ queryKey: ["timetable"], queryFn: () => mockApi.getTimetable() });
  const teachersQuery = useQuery({ queryKey: ["teachers"], queryFn: () => mockApi.listTeachers() });
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: () => mockApi.listClasses() });
  const studentsQuery = useQuery({ queryKey: ["students"], queryFn: () => mockApi.listStudents() });

  const [tab, setTab] = useState<ResultsTab>("results");
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState("JSS 2A");
  const [draftSlots, setDraftSlots] = useState<TimetableSlot[] | null>(null);
  const [slotEditor, setSlotEditor] = useState<SlotEditorState | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutions, setResolutions] = useState<Record<string, string>>({});

  /* ---- Derived data ---- */
  const teachers = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data]);
  const teacherById = useMemo(() => {
    const map = new Map<string, string>();
    for (const teacher of teachers) map.set(teacher.id, teacher.name);
    return map;
  }, [teachers]);

  const classOptions = useMemo(() => {
    const names = new Set<string>([...STUDENT_CLASSES, ...(classesQuery.data ?? []).map((item) => item.name)]);
    return Array.from(names);
  }, [classesQuery.data]);

  const submissions = resultsQuery.data?.submissions ?? [];
  const locked = resultsQuery.data?.locked ?? false;

  const slots = useMemo(() => draftSlots ?? timetableQuery.data ?? [], [draftSlots, timetableQuery.data]);

  useEffect(() => {
    if (timetableQuery.data && draftSlots === null) {
      setDraftSlots(timetableQuery.data);
    }
  }, [timetableQuery.data, draftSlots]);

  const conflicts = useMemo<ScheduleConflict[]>(() => {
    const grouped = new Map<string, TimetableSlot[]>();
    for (const slot of slots) {
      if (!slot.teacherId) continue;
      const key = `${slot.teacherId}|${slot.day}|${slot.period}`;
      const list = grouped.get(key) ?? [];
      list.push(slot);
      grouped.set(key, list);
    }
    const found: ScheduleConflict[] = [];
    for (const [key, group] of grouped) {
      if (group.length > 1) {
        const first = group[0]!;
        found.push({
          key,
          teacherId: first.teacherId,
          day: first.day,
          period: first.period,
          slots: group,
        });
      }
    }
    return found;
  }, [slots]);

  const conflictingSlotIds = useMemo(() => {
    const ids = new Set<string>();
    for (const conflict of conflicts) {
      for (const slot of conflict.slots) ids.add(slot.id);
    }
    return ids;
  }, [conflicts]);

  const classSlots = useMemo(
    () => slots.filter((slot) => slot.className === selectedClass),
    [slots, selectedClass],
  );

  const conflictDescription = (conflict: ScheduleConflict) => {
    const teacherName = teacherById.get(conflict.teacherId) ?? "A teacher";
    const classNames = conflict.slots.map((slot) => slot.className);
    return `Schedule conflict: ${teacherName} is assigned to both ${classNames.join(" and ")} on ${FULL_DAY[conflict.day]} ${periodLabel(conflict.period)} (${periodStart(conflict.period)}).`;
  };

  /* ---- Slot form ---- */
  const slotForm = useForm<SlotValues>({
    resolver: zodResolver(slotSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: SLOT_DEFAULTS,
  });

  /* ---- Mutations ---- */
  const approveMutation = useMutation({
    mutationFn: (className: string) => mockApi.approveSubmission(className),
    onSuccess: (updated) => {
      queryClient.setQueryData<ResultsData>(["results"], (previous) =>
        previous
          ? {
              ...previous,
              submissions: previous.submissions.map((item) =>
                item.className === updated.className ? updated : item,
              ),
            }
          : previous,
      );
      queryClient.invalidateQueries({ queryKey: ["results"] });
      toast({
        title: "Submission approved",
        description: `${updated.className} results are ready to publish.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not approve submission",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const lockMutation = useMutation({
    mutationFn: () => mockApi.publishAndLockResults(),
    onSuccess: () => {
      queryClient.setQueryData<ResultsData>(["results"], (previous) => {
        if (!previous) return previous;
        return {
          locked: true,
          submissions: previous.submissions.map((item) => ({
            ...item,
            approved: true,
            submittedCount: item.totalSubjects,
            awaitingSubject: undefined,
          })),
        };
      });
      queryClient.invalidateQueries({ queryKey: ["results"] });
      queryClient.invalidateQueries({ queryKey: ["grade-sheet"] });
      setLockDialogOpen(false);
      toast({
        title: "Term 1 results published & locked",
        description: "All class results are final. Teachers can no longer edit or submit scores.",
      });
    },
    onError: (error) => {
      toast({
        title: "Could not publish results",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const saveTimetableMutation = useMutation({
    mutationFn: (nextSlots: TimetableSlot[]) => mockApi.saveTimetable(nextSlots),
    onSuccess: (saved) => {
      queryClient.setQueryData<TimetableSlot[]>(["timetable"], saved);
      setDraftSlots(saved);
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher-schedule"] });
      queryClient.invalidateQueries({ queryKey: ["class-timetable"] });
      toast({
        title: "Timetable saved",
        description: "The weekly timetable was updated for every class.",
      });
    },
    onError: (error) => {
      toast({
        title: "Could not save timetable",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  /* ---- Handlers ---- */
  const openAddSlot = (className: string, day: DayName, period: number) => {
    slotForm.reset({
      className,
      day,
      period: String(period) as SlotValues["period"],
      subject: "Mathematics",
      teacherId: teachers[0]?.id ?? "t-okafor",
    });
    setSlotEditor({ mode: "add", className, day, period });
  };

  const openEditSlot = (slot: TimetableSlot) => {
    slotForm.reset({
      className: slot.className,
      day: slot.day,
      period: String(slot.period) as SlotValues["period"],
      subject: (SUBJECT_OPTIONS as readonly string[]).includes(slot.subject)
        ? (slot.subject as SlotValues["subject"])
        : "Mathematics",
      teacherId: slot.teacherId,
    });
    setSlotEditor({ mode: "edit", slot });
  };

  const handleSlotSubmit = (values: SlotValues) => {
    const base = {
      className: values.className,
      day: values.day as DayName,
      period: Number(values.period),
      subject: values.subject,
      teacherId: values.teacherId,
    };
    if (slotEditor?.mode === "edit") {
      const targetId = slotEditor.slot.id;
      setDraftSlots((previous) =>
        (previous ?? []).map((slot) => (slot.id === targetId ? { ...slot, ...base } : slot)),
      );
      toast({
        title: "Timetable slot updated",
        description: `${base.subject} · ${base.className} · ${FULL_DAY[base.day]} ${periodLabel(base.period)}`,
      });
    } else {
      const newSlot: TimetableSlot = { id: `slot-${Date.now()}`, ...base };
      setDraftSlots((previous) => [...(previous ?? []), newSlot]);
      toast({
        title: "Timetable slot added",
        description: `${base.subject} · ${base.className} · ${FULL_DAY[base.day]} ${periodLabel(base.period)}`,
      });
    }
    setSlotEditor(null);
  };

  const handleRemoveSlot = () => {
    if (slotEditor?.mode !== "edit") return;
    const removed = slotEditor.slot;
    setDraftSlots((previous) => (previous ?? []).filter((slot) => slot.id !== removed.id));
    setSlotEditor(null);
    toast({
      title: "Timetable slot removed",
      description: `${removed.subject} was removed from ${removed.className} on ${FULL_DAY[removed.day]} ${periodLabel(removed.period)}.`,
    });
  };

  const openResolveConflicts = () => {
    const next: Record<string, string> = {};
    for (const conflict of conflicts) {
      const last = conflict.slots[conflict.slots.length - 1];
      if (last) next[conflict.key] = last.id;
    }
    setResolutions(next);
    setResolveOpen(true);
  };

  const applyResolutions = () => {
    const removeIds = new Set(Object.values(resolutions));
    setDraftSlots((previous) => (previous ?? []).filter((slot) => !removeIds.has(slot.id)));
    setResolveOpen(false);
    setResolutions({});
    toast({
      title: "Conflict resolved",
      description: "The conflicting allocation was removed. Save the timetable to keep this change.",
    });
  };

  const generateClassReportCards = (submission: ClassSubmission) => {
    const classStudents = (studentsQuery.data ?? [])
      .filter((student) => student.className === submission.className)
      .sort((a, b) => b.averageScore - a.averageScore);
    const fileName = `${submission.className.replace(/\s+/g, "_")}_Term1_ReportCards.pdf`;
    downloadPdf({
      fileName,
      title: "Term 1 Report Cards",
      subtitle: `${submission.className} · ${submission.studentCount} Students · 2026/2027 Session`,
      badge: locked ? "Published & Locked" : "Published",
      meta: [`Class Teacher: ${submission.submittedBy}`, `Subjects submitted: ${submission.totalSubjects}/${submission.totalSubjects}`],
      rows: [
        { label: "Class", value: submission.className, bold: true },
        { label: "Students", value: String(submission.studentCount) },
        { label: "Submitted By", value: submission.submittedBy },
      ],
      tableHeader: ["Student", "Admission No.", "Average", "Grade", "Position"],
      tableRows: classStudents.map((student) => [
        `${student.firstName} ${student.lastName}`,
        student.admissionNo,
        `${student.averageScore}%`,
        gradeForScore(student.averageScore),
        ordinal(student.classPosition),
      ]),
      footer: [
        "Lighthouse Schools · Victoria Island, Lagos",
        "Official Term 1 report card bundle generated from approved class submissions.",
      ],
    });
    toast({
      title: "Report cards generated",
      description: `${fileName} downloaded for ${submission.className}.`,
    });
  };

  const slotErrors = slotForm.formState.errors;
  const activeSlotEditor = slotEditor;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Results & Timetable Builder"
        description="Review class submissions, publish and lock Term 1 results, and build a conflict-free timetable."
        actions={
          locked ? (
            <Badge variant="success" className="px-3 py-1.5 text-[12px]">
              <Lock aria-hidden="true" />
              Term 1 Results Locked
            </Badge>
          ) : (
            <Button type="button" variant="navy" onClick={() => setLockDialogOpen(true)}>
              <Lock className="size-4" aria-hidden="true" />
              Publish &amp; Lock Term 1
            </Button>
          )
        }
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as ResultsTab)}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="results" className="flex-1 sm:flex-none">
            Results &amp; Report Cards
          </TabsTrigger>
          <TabsTrigger value="timetable" className="flex-1 sm:flex-none">
            Timetable Builder
            {conflicts.length > 0 ? (
              <Badge variant="warning" className="ml-1 px-1.5 py-0 text-[10px]">
                {conflicts.length}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* Results tab                                                       */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="results" className="space-y-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold text-navy">Class Result Submissions (Term 1)</h2>
            <p className="text-[13px] text-muted-foreground">
              Review teacher submissions, lock scores, and generate PDF report cards.
            </p>
          </div>

          {locked ? (
            <Alert variant="success">
              <Lock aria-hidden="true" />
              <AlertDescription>
                Term 1 results are published and locked. Scores are final and teachers can no longer edit grades.
              </AlertDescription>
            </Alert>
          ) : null}

          {resultsQuery.isLoading ? (
            <Card className="p-4 sm:p-5">
              <ListSkeleton rows={3} />
            </Card>
          ) : resultsQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Could not load result submissions</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => resultsQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : submissions.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No submissions yet"
              description="Class result submissions from teachers will appear here for review."
            />
          ) : (
            <ul className="space-y-3">
              {submissions.map((submission) => {
                const approving = approveMutation.isPending && approveMutation.variables === submission.className;
                return (
                  <li key={submission.className}>
                    <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "flex size-10 shrink-0 items-center justify-center rounded-lg",
                            submission.approved ? "bg-emerald-soft text-[#047857]" : "bg-amber-soft text-[#92400e]",
                          )}
                          aria-hidden="true"
                        >
                          <FileText className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[15px] font-semibold text-navy">
                              {submission.className} — {submission.studentCount} Students
                            </h3>
                            <Badge variant={submission.approved ? "success" : "warning"}>
                              {submission.approved ? "Published" : "Pending Review"}
                            </Badge>
                          </div>
                          <p className="mt-1 text-[13px] text-muted-foreground">
                            {submission.approved
                              ? `All ${submission.totalSubjects} subjects submitted by ${submission.submittedBy}`
                              : `${submission.submittedCount}/${submission.totalSubjects} subjects submitted • Awaiting ${submission.awaitingSubject ?? "review"} (${submission.submittedBy})`}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                        {submission.approved ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full sm:w-auto"
                            onClick={() => generateClassReportCards(submission)}
                          >
                            <FileText className="size-4" aria-hidden="true" />
                            Generate {submission.studentCount} PDFs
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            className="w-full sm:w-auto"
                            disabled={approveMutation.isPending}
                            onClick={() => approveMutation.mutate(submission.className)}
                          >
                            {approving ? (
                              <>
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                Approving...
                              </>
                            ) : (
                              "Approve"
                            )}
                          </Button>
                        )}
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* Timetable builder tab                                             */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="timetable" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:w-56">
              <Label htmlFor="timetable-class" className="mb-1.5">
                Class Timetable
              </Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="timetable-class" aria-label="Choose class timetable">
                  <SelectValue placeholder="Choose class" />
                </SelectTrigger>
                <SelectContent>
                  {classOptions.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col items-stretch gap-1 sm:items-end">
              <Button
                type="button"
                onClick={() => saveTimetableMutation.mutate(slots)}
                disabled={conflicts.length > 0 || saveTimetableMutation.isPending || timetableQuery.isLoading}
                className="w-full sm:w-auto"
              >
                {saveTimetableMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="size-4" aria-hidden="true" />
                    Save Timetable
                  </>
                )}
              </Button>
              {conflicts.length > 0 ? (
                <p className="text-[12px] font-medium text-[#92400e]">
                  Resolve the schedule conflict before saving.
                </p>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  Tap a slot to edit, or an empty period to add a class.
                </p>
              )}
            </div>
          </div>

          {conflicts.map((conflict) => (
            <Alert key={conflict.key} variant="warning">
              <AlertTriangle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <AlertDescription className="font-medium">{conflictDescription(conflict)}</AlertDescription>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full shrink-0 border-amber/50 bg-white text-warning-foreground hover:bg-amber-soft sm:w-auto"
                  onClick={openResolveConflicts}
                >
                  Resolve
                </Button>
              </div>
            </Alert>
          ))}

          {timetableQuery.isLoading ? (
            <Card className="p-4 sm:p-5">
              <ListSkeleton rows={4} />
            </Card>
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
          ) : (
            <Card className="p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-navy">{selectedClass} Weekly Timetable</h2>
                <Badge variant="navy">
                  {PERIODS.length} periods · {DAYS.length} days
                </Badge>
              </div>

              {/* Desktop grid */}
              <div className="hidden lg:block">
                <div className="grid grid-cols-[92px_repeat(5,minmax(0,1fr))] gap-2">
                  <div aria-hidden="true" />
                  {DAYS.map((day) => (
                    <div
                      key={day}
                      className="rounded-lg bg-muted/70 px-2 py-2 text-center text-[12px] font-semibold text-navy"
                    >
                      {FULL_DAY[day]}
                    </div>
                  ))}

                  {PERIODS.map((period) => (
                    <Fragment key={period.index}>
                      <div className="flex flex-col justify-center rounded-lg bg-background/70 px-2 py-2 text-[11px] leading-tight text-muted-foreground">
                        <span className="font-semibold text-navy">{period.label}</span>
                        <span className="mt-0.5">{period.time}</span>
                      </div>
                      {DAYS.map((day) => {
                        const slot = classSlots.find((item) => item.day === day && item.period === period.index);
                        const isConflict = slot ? conflictingSlotIds.has(slot.id) : false;
                        return (
                          <div key={`${period.index}-${day}`}>
                            {slot ? (
                              <button
                                type="button"
                                onClick={() => openEditSlot(slot)}
                                aria-label={`Edit ${slot.subject} for ${selectedClass} on ${FULL_DAY[day]} ${period.label}`}
                                className={cn(
                                  "transition-state flex h-full min-h-[84px] w-full flex-col items-start justify-center gap-1 rounded-lg border p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isConflict
                                    ? "border-amber/70 bg-amber-soft/60 hover:bg-amber-soft"
                                    : "border-border bg-white hover:border-navy/25 hover:bg-background/60",
                                )}
                              >
                                <span className="text-[13px] font-semibold leading-snug text-navy">
                                  {slot.subject}
                                </span>
                                <span className="w-full truncate text-[11px] font-medium text-muted-foreground">
                                  {teacherById.get(slot.teacherId) ?? "Unassigned"}
                                </span>
                                {isConflict ? (
                                  <Badge variant="warning" className="mt-0.5 px-1.5 py-0 text-[10px]">
                                    Conflict
                                  </Badge>
                                ) : null}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAddSlot(selectedClass, day, period.index)}
                                aria-label={`Add slot for ${selectedClass} on ${FULL_DAY[day]} ${period.label}`}
                                className="transition-state flex h-full min-h-[84px] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border bg-background/40 text-[12px] font-medium text-muted-foreground outline-none hover:border-emerald/55 hover:bg-emerald-soft/30 hover:text-[#065f46] focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Plus className="size-4" aria-hidden="true" />
                                Add slot
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </Fragment>
                  ))}
                </div>
              </div>

              {/* Mobile / tablet stacked day cards */}
              <div className="space-y-3 lg:hidden">
                {DAYS.map((day) => (
                  <div key={day} className="rounded-xl border border-border bg-white p-3.5">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {FULL_DAY[day]}
                    </p>
                    <ul className="mt-2.5 space-y-2">
                      {PERIODS.map((period) => {
                        const slot = classSlots.find((item) => item.day === day && item.period === period.index);
                        const isConflict = slot ? conflictingSlotIds.has(slot.id) : false;
                        return (
                          <li key={period.index}>
                            {slot ? (
                              <button
                                type="button"
                                onClick={() => openEditSlot(slot)}
                                className={cn(
                                  "transition-state flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isConflict
                                    ? "border-amber/70 bg-amber-soft/60 hover:bg-amber-soft"
                                    : "border-border bg-background/40 hover:border-navy/25",
                                )}
                              >
                                <span className="min-w-0">
                                  <span className="block truncate text-[13px] font-semibold text-navy">
                                    {slot.subject}
                                  </span>
                                  <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                                    {teacherById.get(slot.teacherId) ?? "Unassigned"} · {period.time}
                                  </span>
                                </span>
                                <span className="flex shrink-0 items-center gap-1.5">
                                  {isConflict ? <Badge variant="warning">Conflict</Badge> : null}
                                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openAddSlot(selectedClass, day, period.index)}
                                className="transition-state flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border border-dashed border-border bg-background/40 px-3 py-2.5 text-left outline-none hover:border-emerald/55 hover:bg-emerald-soft/30 focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <span className="text-[12px] text-muted-foreground">
                                  <span className="font-semibold text-navy">{period.label}</span> · {period.time}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
                                  <Plus className="size-3.5" aria-hidden="true" />
                                  Add
                                </span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* ------------------------------------------------------------------ */}
      {/* Publish & Lock confirmation dialog                                  */}
      {/* ------------------------------------------------------------------ */}
      <Dialog open={lockDialogOpen} onOpenChange={setLockDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-navy-soft text-navy" aria-hidden="true">
              <Lock className="size-5" />
            </div>
            <DialogTitle>Publish &amp; Lock Term 1 Results?</DialogTitle>
            <DialogDescription>
              Publishing locks every Term 1 score and generates final report cards. Teachers will no longer be able to
              edit or resubmit grades after this action.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLockDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="navy" disabled={lockMutation.isPending} onClick={() => lockMutation.mutate()}>
              {lockMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Publishing...
                </>
              ) : (
                <>
                  <Lock className="size-4" aria-hidden="true" />
                  Publish &amp; Lock
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Resolve conflict dialog                                             */}
      {/* ------------------------------------------------------------------ */}
      <Dialog open={resolveOpen} onOpenChange={setResolveOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Resolve Schedule Conflict</DialogTitle>
            <DialogDescription>
              A teacher cannot teach two classes in the same period. Choose which allocation to unassign, then save the
              timetable.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {conflicts.map((conflict) => (
              <fieldset key={conflict.key} className="rounded-xl border border-border p-3.5">
                <legend className="px-1 text-[13px] font-semibold text-navy">
                  {teacherById.get(conflict.teacherId) ?? "Teacher"} · {FULL_DAY[conflict.day]} {periodLabel(conflict.period)}
                </legend>
                <div className="mt-1 space-y-2">
                  {conflict.slots.map((slot) => {
                    const checked = resolutions[conflict.key] === slot.id;
                    return (
                      <label
                        key={slot.id}
                        className={cn(
                          "transition-state flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-[13px]",
                          checked
                            ? "border-emerald/45 bg-emerald-soft/60 text-navy"
                            : "border-border bg-white text-muted-foreground hover:border-navy/25",
                        )}
                      >
                        <input
                          type="radio"
                          name={conflict.key}
                          value={slot.id}
                          checked={checked}
                          onChange={() =>
                            setResolutions((previous) => ({ ...previous, [conflict.key]: slot.id }))
                          }
                          className="size-4 accent-[#047857]"
                        />
                        <span>
                          <span className="font-semibold text-navy">{slot.className}</span> — {slot.subject}{" "}
                          <span className="text-[12px] text-muted-foreground">(unassign this allocation)</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setResolveOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={applyResolutions}>
              Apply Resolution
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Add / edit timetable slot dialog                                    */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={Boolean(activeSlotEditor)}
        onOpenChange={(open) => {
          if (!open) setSlotEditor(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {activeSlotEditor?.mode === "edit" ? "Edit Timetable Slot" : "Add Timetable Slot"}
            </DialogTitle>
            <DialogDescription>
              {activeSlotEditor?.mode === "edit"
                ? "Update the allocation or remove this slot from the draft timetable."
                : "Assign a subject and teacher to a class period."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={slotForm.handleSubmit(handleSlotSubmit)} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="slot-class">Class</Label>
                <Controller
                  control={slotForm.control}
                  name="className"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="slot-class" aria-label="Class">
                        <SelectValue placeholder="Choose class" />
                      </SelectTrigger>
                      <SelectContent>
                        {classOptions.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-day">Day</Label>
                <Controller
                  control={slotForm.control}
                  name="day"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="slot-day" aria-label="Day">
                        <SelectValue placeholder="Choose day" />
                      </SelectTrigger>
                      <SelectContent>
                        {DAYS.map((day) => (
                          <SelectItem key={day} value={day}>
                            {FULL_DAY[day]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="slot-period">Period</Label>
                <Controller
                  control={slotForm.control}
                  name="period"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="slot-period" aria-label="Period">
                        <SelectValue placeholder="Choose period" />
                      </SelectTrigger>
                      <SelectContent>
                        {PERIODS.map((period) => (
                          <SelectItem key={period.index} value={String(period.index)}>
                            {period.label} ({period.time})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-subject">Subject</Label>
                <Controller
                  control={slotForm.control}
                  name="subject"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="slot-subject" aria-label="Subject">
                        <SelectValue placeholder="Choose subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {SUBJECT_OPTIONS.map((subject) => (
                          <SelectItem key={subject} value={subject}>
                            {subject}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="slot-teacher">Teacher</Label>
              <Controller
                control={slotForm.control}
                name="teacherId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="slot-teacher" aria-label="Teacher" aria-invalid={Boolean(slotErrors.teacherId)}>
                      <SelectValue placeholder="Choose teacher" />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers.map((teacher) => (
                        <SelectItem key={teacher.id} value={teacher.id}>
                          {teacher.name} — {teacher.primarySubject}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {slotErrors.teacherId ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {slotErrors.teacherId.message}
                </p>
              ) : (
                <p className="text-[12px] text-muted-foreground">
                  Conflicts are detected automatically when a teacher is double-booked.
                </p>
              )}
            </div>

            <DialogFooter className="sm:justify-between">
              {activeSlotEditor?.mode === "edit" ? (
                <Button
                  type="button"
                  variant="destructive-outline"
                  className="sm:mr-auto"
                  onClick={handleRemoveSlot}
                >
                  Remove Slot
                </Button>
              ) : null}
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button type="button" variant="outline" onClick={() => setSlotEditor(null)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {activeSlotEditor?.mode === "edit" ? "Save Slot" : "Add Slot"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Keep the linter honest about the demo ledger formatting helper.
export const formatFeeHint = (amount: number) => formatNaira(amount);

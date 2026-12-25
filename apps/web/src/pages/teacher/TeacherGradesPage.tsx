import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Info,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  GRADE_SCALE_NOTE,
  mockApi,
  SUBJECT_OPTIONS,
  TERM_OPTIONS,
  type GradeSheetRow,
} from "@/lib/mock";
import { clamp, cn, gradeForScore, ordinal } from "@/lib/utils";
import type { GradeSheetStatus } from "@/types";

function termNameFromOption(option: string): string {
  return option.startsWith("Term 1") ? "Term 1" : "Term 2";
}

const FALLBACK_CLASSES = ["JSS 2A", "JSS 1A", "SS1A"];

export default function TeacherGradesPage() {
  const { toast } = useToast();

  const classesQuery = useQuery({
    queryKey: ["classes"],
    queryFn: () => mockApi.listClasses(),
  });

  const subjectsQuery = useQuery({
    queryKey: ["subjects"],
    queryFn: () => mockApi.listSubjects(),
  });

  const classOptions = useMemo(() => {
    const names = (classesQuery.data ?? []).map((item) => item.name);
    return names.length > 0 ? names : FALLBACK_CLASSES;
  }, [classesQuery.data]);

  const subjectOptions = useMemo(() => {
    const names = (subjectsQuery.data ?? []).map((item) => item.name);
    return names.length > 0 ? names : [...SUBJECT_OPTIONS];
  }, [subjectsQuery.data]);

  const [className, setClassName] = useState<string>(classOptions[0]);
  const [subject, setSubject] = useState<string>(subjectOptions[0] ?? "Basic Science");
  const [termOption, setTermOption] = useState<string>(TERM_OPTIONS[0]);
  const term = termNameFromOption(termOption);

  const sheetQuery = useQuery({
    queryKey: ["grade-sheet", className, subject, term],
    queryFn: () => mockApi.getGradeSheet(className, subject, term),
  });

  const [rows, setRows] = useState<GradeSheetRow[]>([]);
  const [sheetStatus, setSheetStatus] = useState<GradeSheetStatus>("Draft");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!sheetQuery.data) return;
    setRows(sheetQuery.data.rows.map((row) => ({ ...row })));
    setSheetStatus(sheetQuery.data.status as GradeSheetStatus);
    setDirty(false);
  }, [sheetQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (variables: {
      className: string;
      subject: string;
      term: string;
      rows: GradeSheetRow[];
      status: GradeSheetStatus;
    }) =>
      mockApi.saveGradeSheet(
        variables.className,
        variables.subject,
        variables.term,
        variables.rows,
        variables.status,
      ),
    onSuccess: (result, variables) => {
      setSheetStatus(result.status as GradeSheetStatus);
      setDirty(false);
      if (variables.status === "Submitted") {
        toast({
          title: `Scores submitted to Admin for ${variables.term} review.`,
          description: `${variables.className} • ${variables.subject} • ${variables.rows.length} students`,
        });
      } else {
        toast({
          title: "Draft saved",
          description: `${variables.className} • ${variables.subject} • ${variables.term} scores saved as draft.`,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Could not save scores",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const computed = useMemo(() => {
    const totals = rows.map(
      (row) => clamp(row.ca1, 0, 20) + clamp(row.ca2, 0, 20) + clamp(row.exam, 0, 60),
    );
    return rows.map((row, index) => {
      const total = totals[index] ?? 0;
      return {
        row,
        total,
        grade: gradeForScore(total),
        rank: 1 + totals.filter((other) => other > total).length,
      };
    });
  }, [rows]);

  const updateScore = (
    studentId: string,
    field: "ca1" | "ca2" | "exam",
    raw: string,
  ) => {
    const max = field === "exam" ? 60 : 20;
    const parsed = raw === "" ? 0 : Number(raw);
    const value = clamp(Number.isFinite(parsed) ? Math.round(parsed) : 0, 0, max);
    setRows((previous) =>
      previous.map((row) => (row.studentId === studentId ? { ...row, [field]: value } : row)),
    );
    setDirty(true);
  };

  const locked = sheetQuery.data?.locked ?? false;
  const pending = saveMutation.isPending;
  const inputsDisabled = locked || pending;
  const displayedStatus: GradeSheetStatus | "Locked" = locked ? "Locked" : sheetStatus;
  const statusVariant =
    displayedStatus === "Draft"
      ? "muted"
      : displayedStatus === "Submitted"
        ? "navy"
        : displayedStatus === "Locked"
          ? "destructive"
          : "success";

  const handleSave = (status: "Draft" | "Submitted") => {
    saveMutation.mutate({ className, subject, term, rows, status });
  };

  const savingDraft = pending && saveMutation.variables?.status === "Draft";
  const submitting = pending && saveMutation.variables?.status === "Submitted";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Grades Entry"
        description={`${className} • ${subject} • ${term}`}
        backTo="/teacher/dashboard"
        backLabel="Teacher Dashboard"
        actions={
          <>
            {dirty ? (
              <Badge variant="warning" className="min-h-7 px-3">
                Unsaved changes
              </Badge>
            ) : null}
            <Badge variant={statusVariant} className="min-h-7 px-3 text-[12px]">
              {displayedStatus}
            </Badge>
          </>
        }
      />

      {/* Class / Subject / Term selectors */}
      <Card className="p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="grades-class">Class</Label>
            <Select value={className} onValueChange={setClassName}>
              <SelectTrigger id="grades-class" aria-label="Class">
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
          <div className="space-y-1.5">
            <Label htmlFor="grades-subject">Subject</Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger id="grades-subject" aria-label="Subject">
                <SelectValue placeholder="Choose subject" />
              </SelectTrigger>
              <SelectContent>
                {subjectOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="grades-term">Term</Label>
            <Select value={termOption} onValueChange={setTermOption}>
              <SelectTrigger id="grades-term" aria-label="Term">
                <SelectValue placeholder="Choose term" />
              </SelectTrigger>
              <SelectContent>
                {TERM_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Total = CA 1 (20) + CA 2 (20) + Exam (60). {GRADE_SCALE_NOTE}
          </span>
        </p>
      </Card>

      {sheetQuery.isLoading ? (
        <Card className="p-4 sm:p-5">
          <ListSkeleton rows={4} />
        </Card>
      ) : sheetQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load the grade sheet</AlertTitle>
              <AlertDescription>Check your connection and try again.</AlertDescription>
            </div>
            <Button variant="outline" onClick={() => sheetQuery.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Alert>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students in this class"
          description="Choose another class or ask the school admin office to enroll students before entering scores."
        />
      ) : (
        <>
          <ul className="motion-stagger space-y-3">
            {computed.map(({ row, total, grade, rank }) => (
              <li key={row.studentId}>
                <Card className={cn("p-4", locked && "bg-muted/25")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy">{row.fullName}</p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {ordinal(rank)} Position • {row.admissionNo}
                      </p>
                    </div>
                    <p
                      className="shrink-0 text-[17px] font-bold tracking-[-0.01em] text-navy tabular-nums"
                      aria-live="polite"
                    >
                      {total}% <span className="text-[13px] font-semibold text-muted-foreground">({grade})</span>
                    </p>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <Label
                        htmlFor={`ca1-${row.studentId}`}
                        className="text-[12px] font-medium text-muted-foreground"
                      >
                        CA 1 (20)
                      </Label>
                      <Input
                        id={`ca1-${row.studentId}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={20}
                        step={1}
                        value={row.ca1}
                        disabled={inputsDisabled}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => updateScore(row.studentId, "ca1", event.target.value)}
                        aria-label={`CA 1 for ${row.fullName} out of 20`}
                        className="h-11 text-center font-semibold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`ca2-${row.studentId}`}
                        className="text-[12px] font-medium text-muted-foreground"
                      >
                        CA 2 (20)
                      </Label>
                      <Input
                        id={`ca2-${row.studentId}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={20}
                        step={1}
                        value={row.ca2}
                        disabled={inputsDisabled}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => updateScore(row.studentId, "ca2", event.target.value)}
                        aria-label={`CA 2 for ${row.fullName} out of 20`}
                        className="h-11 text-center font-semibold tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor={`exam-${row.studentId}`}
                        className="text-[12px] font-medium text-muted-foreground"
                      >
                        Exam (60)
                      </Label>
                      <Input
                        id={`exam-${row.studentId}`}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={60}
                        step={1}
                        value={row.exam}
                        disabled={inputsDisabled}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => updateScore(row.studentId, "exam", event.target.value)}
                        aria-label={`Exam for ${row.fullName} out of 60`}
                        className="h-11 text-center font-semibold tabular-nums"
                      />
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>

          {/* Save / Submit actions */}
          <Card className="p-4 sm:p-5">
            {locked ? (
              <Alert variant="warning" className="mb-4">
                <AlertCircle aria-hidden="true" />
                <div>
                  <AlertTitle>Term 1 results are locked</AlertTitle>
                  <AlertDescription>
                    The School Admin has published and locked Term 1 scores. Contact the admin office if a correction is
                    required.
                  </AlertDescription>
                </div>
              </Alert>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                {dirty
                  ? "You have unsaved score changes. Save a draft or submit for admin approval."
                  : sheetStatus === "Submitted"
                    ? "Scores are awaiting admin approval. You can still revise and resubmit before results are locked."
                    : "Scores stay as a private draft until you submit them for admin approval."}
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSave("Draft")}
                  disabled={inputsDisabled}
                  className="w-full sm:w-auto"
                >
                  {savingDraft ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" aria-hidden="true" />
                      Save Draft
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  onClick={() => handleSave("Submitted")}
                  disabled={inputsDisabled}
                  className="w-full sm:w-auto"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <Send className="size-4" aria-hidden="true" />
                      Submit for Approval
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Download,
  GraduationCap,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  SearchX,
  UserPlus,
  UserX,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { FeeStatusBadge, GradeBadge } from "@/components/features/StatusBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { mockApi, STUDENT_CLASSES, type EnrollStudentInput } from "@/lib/mock";
import { downloadPdf } from "@/lib/pdf";
import { cn, formatNaira, gradeForScore, initialsOf, ordinal } from "@/lib/utils";
import type { Student } from "@/types";

const CLASS_FEE: Record<string, number> = {
  "JSS 1A": 125000,
  "JSS 2A": 125000,
  "SS1A": 145000,
};
const BUS_FEE = 30000;

const FEE_PLANS = ["Day Student — Term 1 Tuition", "Day Student + School Bus"] as const;

const enrollSchema = z.object({
  lastName: z.string().trim().min(2, "Surname must be at least 2 characters."),
  firstName: z.string().trim().min(2, "First name must be at least 2 characters."),
  className: z.enum(STUDENT_CLASSES),
  gender: z.enum(["Female", "Male"]),
  parentName: z.string().trim().min(2, "Parent or guardian name is required."),
  parentPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number.")
    .regex(/^[0-9+\s-]+$/, "Phone number can only contain digits, spaces, + and -."),
  parentEmail: z.string().trim().min(1, "Guardian email is required.").email("Enter a valid email address."),
  medicalNotes: z.string().trim().max(200, "Keep medical notes under 200 characters."),
  feePlan: z.enum(FEE_PLANS),
});

type EnrollValues = z.infer<typeof enrollSchema>;

const editSchema = z.object({
  className: z.enum(STUDENT_CLASSES),
  parentName: z.string().trim().min(2, "Guardian name is required."),
  parentPhone: z.string().trim().min(7, "Enter a valid phone number."),
});

type EditValues = z.infer<typeof editSchema>;

type EnrollStep = 1 | 2 | 3;

const STEP_FIELDS: Record<EnrollStep, (keyof EnrollValues)[]> = {
  1: ["lastName", "firstName", "className", "gender"],
  2: ["parentName", "parentPhone", "parentEmail", "medicalNotes"],
  3: ["feePlan"],
};

const ENROLL_DEFAULTS: EnrollValues = {
  lastName: "",
  firstName: "",
  className: "JSS 2A",
  gender: "Female",
  parentName: "",
  parentPhone: "",
  parentEmail: "",
  medicalNotes: "",
  feePlan: "Day Student — Term 1 Tuition",
};

function reportCardPdf(student: Student) {
  const fileName = `${student.firstName}_${student.lastName}_Term1_ReportCard.pdf`;
  downloadPdf({
    fileName,
    title: "Term 1 Report Card",
    subtitle: `${student.firstName} ${student.lastName} · ${student.className} · ${student.admissionNo}`,
    badge: `Overall Average: ${student.averageScore}% (${gradeForScore(student.averageScore)})`,
    meta: [
      "2026/2027 Academic Session · First Term",
      `Class Position: ${ordinal(student.classPosition)}`,
      `Attendance: ${student.attendanceRate}%`,
    ],
    rows: [
      { label: "Admission No.", value: student.admissionNo },
      { label: "Class", value: student.className },
      { label: "Guardian", value: student.parentName },
      { label: "Term 1 Fee Balance", value: formatNaira(student.feeBalance), bold: true },
    ],
    footer: [
      "Lighthouse Schools · Victoria Island, Lagos",
      "Admin directory snapshot. Official term report cards are published after results lock.",
    ],
  });
  return fileName;
}

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const studentsQuery = useQuery({ queryKey: ["students"], queryFn: () => mockApi.listStudents() });
  const overviewQuery = useQuery({
    queryKey: ["school-overview"],
    queryFn: () => mockApi.getSchoolOverview(),
    staleTime: 60_000,
  });

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [enrollStep, setEnrollStep] = useState<EnrollStep>(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<Student | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Student | null>(null);

  /* ---- Enroll form ---- */
  const enrollForm = useForm<EnrollValues>({
    resolver: zodResolver(enrollSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: ENROLL_DEFAULTS,
  });
  const enrollValues = enrollForm.watch();

  /* ---- Edit form ---- */
  const editForm = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { className: "JSS 2A", parentName: "", parentPhone: "" },
  });

  useEffect(() => {
    if (editTarget) {
      editForm.reset({
        className: editTarget.className as EditValues["className"],
        parentName: editTarget.parentName,
        parentPhone: editTarget.parentPhone,
      });
    }
  }, [editTarget, editForm]);

  // Link from dashboard: /admin/students?enroll=1 opens the multi-step dialog.
  useEffect(() => {
    if (searchParams.get("enroll") === "1") {
      setEnrollStep(1);
      setEnrollOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const enrollMutation = useMutation({
    mutationFn: (values: EnrollValues) => {
      const payload: EnrollStudentInput = {
        firstName: values.firstName,
        lastName: values.lastName,
        gender: values.gender,
        className: values.className,
        parentName: values.parentName,
        parentPhone: values.parentPhone,
        parentEmail: values.parentEmail,
        medicalNotes: values.medicalNotes,
        feePlan: values.feePlan,
      };
      return mockApi.enrollStudent(payload);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Student[]>(["students"], (previous) => [created, ...(previous ?? [])]);
      queryClient.invalidateQueries({ queryKey: ["fees"] });
      setEnrollOpen(false);
      setEnrollStep(1);
      enrollForm.reset(ENROLL_DEFAULTS);
      setSearch("");
      setClassFilter("all");
      toast({
        title: "Student enrolled — guardian invited",
        description: `${created.firstName} ${created.lastName} was added to ${created.className}. A profile setup link was emailed to ${created.parentEmail}.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not enroll student",
        description: error instanceof Error ? error.message : "Please check the details and try again.",
        variant: "error",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (variables: { id: string; values: EditValues }) =>
      mockApi.updateStudent(variables.id, variables.values),
    onSuccess: (updated) => {
      queryClient.setQueryData<Student[]>(["students"], (previous) =>
        (previous ?? []).map((student) => (student.id === updated.id ? updated : student)),
      );
      setEditTarget(null);
      toast({ title: "Student updated", description: `${updated.firstName} ${updated.lastName}'s profile was saved.` });
    },
    onError: (error) => {
      toast({
        title: "Could not update student",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const activeMutation = useMutation({
    mutationFn: (variables: { id: string; active: boolean }) =>
      mockApi.setStudentActive(variables.id, variables.active),
    onSuccess: (updated) => {
      queryClient.setQueryData<Student[]>(["students"], (previous) =>
        (previous ?? []).map((student) => (student.id === updated.id ? updated : student)),
      );
      setDeactivateTarget(null);
      setSelectedId(null);
      toast({
        title: "Student deactivated",
        description: `${updated.firstName} ${updated.lastName}'s portal access and future invoices are paused.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not deactivate student",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const students = studentsQuery.data ?? [];

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesClass = classFilter === "all" || student.className === classFilter;
      if (!matchesClass) return false;
      if (!query) return true;
      const fullName = `${student.firstName} ${student.lastName}`.toLowerCase();
      return fullName.includes(query) || student.admissionNo.toLowerCase().includes(query);
    });
  }, [students, search, classFilter]);

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === selectedId) ?? null,
    [students, selectedId],
  );

  const selectedGrade = selectedStudent ? gradeForScore(selectedStudent.averageScore) : null;

  const openEnroll = () => {
    enrollForm.reset(ENROLL_DEFAULTS);
    setEnrollStep(1);
    setEnrollOpen(true);
  };

  const handleEnrollOpenChange = (open: boolean) => {
    setEnrollOpen(open);
    if (!open) {
      setEnrollStep(1);
      enrollForm.reset(ENROLL_DEFAULTS);
    }
  };

  const goNext = async () => {
    const valid = await enrollForm.trigger(STEP_FIELDS[enrollStep], { shouldFocus: true });
    if (!valid) return;
    setEnrollStep((step) => (step === 1 ? 2 : 3));
  };

  const handleDownloadReport = (student: Student) => {
    const fileName = reportCardPdf(student);
    toast({ title: "Report card downloaded", description: `${fileName} saved to your device.` });
  };

  const handleOpenEdit = (student: Student) => {
    setSelectedId(null);
    setEditTarget(student);
  };

  const tuition = CLASS_FEE[enrollValues.className] ?? 125000;
  const planTotal = enrollValues.feePlan === "Day Student + School Bus" ? tuition + BUS_FEE : tuition;

  const enrollErrors = enrollForm.formState.errors;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Students"
        description="Search, enroll and manage student profiles across the school."
        actions={
          <Button type="button" onClick={openEnroll}>
            <UserPlus className="size-4" aria-hidden="true" />
            Enroll New Student
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by name or admission no."
                  aria-label="Search students by name or admission number"
                  className="pl-9"
                />
              </div>
              <div className="w-full sm:w-52">
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger aria-label="Filter by class">
                    <SelectValue placeholder="All classes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    {STUDENT_CLASSES.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="navy">
                Directory ({overviewQuery.data?.activeStudents ?? 504})
              </Badge>
              <span className="text-[12px] font-medium text-muted-foreground">
                Showing {filtered.length} of {students.length} loaded profiles
              </span>
            </div>
          </div>

          {studentsQuery.isLoading ? (
            <ListSkeleton rows={6} />
          ) : studentsQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Could not load students</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => studentsQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No matching students found"
              description="Try a different name, admission number or clear the class filter to see every student."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setClassFilter("all");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Student</TableHead>
                      <TableHead>Admission No.</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Fee Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((student) => (
                      <TableRow key={student.id} className={cn(!student.active && "opacity-60")}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] font-semibold text-navy"
                              aria-hidden="true"
                            >
                              {initialsOf(`${student.firstName} ${student.lastName}`)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-navy">
                                {student.firstName} {student.lastName}
                                {!student.active ? (
                                  <Badge variant="muted" className="ml-2">
                                    Inactive
                                  </Badge>
                                ) : null}
                              </p>
                              <p className="truncate text-[12px] text-muted-foreground">
                                Parent: {student.parentName}
                              </p>
                              {student.parentStatus === "pending" ? (
                                <p className="truncate text-[12px] font-medium text-warning-foreground">
                                  Guardian profile not set up
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium text-muted-foreground tabular-nums">
                          {student.admissionNo}
                        </TableCell>
                        <TableCell>{student.className}</TableCell>
                        <TableCell>
                          <FeeStatusBadge status={student.feeStatus} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => setSelectedId(student.id)}>
                            Open profile
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile stacked cards */}
              <ul className="space-y-2.5 md:hidden">
                {filtered.map((student) => (
                  <li key={student.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(student.id)}
                      className={cn(
                        "transition-state flex w-full items-center gap-3 rounded-xl border border-border bg-white p-3.5 text-left outline-none hover:border-navy/25 focus-visible:ring-2 focus-visible:ring-ring",
                        !student.active && "opacity-65",
                      )}
                    >
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] font-semibold text-navy"
                        aria-hidden="true"
                      >
                        {initialsOf(`${student.firstName} ${student.lastName}`)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-navy">
                            {student.firstName} {student.lastName}
                          </span>
                          {!student.active ? <Badge variant="muted">Inactive</Badge> : null}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                          {student.className} • {student.admissionNo}
                        </span>
                      </span>
                      <FeeStatusBadge status={student.feeStatus} />
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* ------------------------------------------------------------------ */}
      {/* Student profile sheet — 4 tabs                                       */}
      {/* ------------------------------------------------------------------ */}
      <Sheet open={Boolean(selectedStudent)} onOpenChange={(open) => (open ? undefined : setSelectedId(null))}>
        <SheetContent side="responsive" className="sm:max-w-lg">
          {selectedStudent ? (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-full bg-navy text-[15px] font-semibold text-white"
                    aria-hidden="true"
                  >
                    {initialsOf(`${selectedStudent.firstName} ${selectedStudent.lastName}`)}
                  </span>
                  <div className="min-w-0">
                    <SheetTitle className="truncate">
                      {selectedStudent.firstName} {selectedStudent.lastName}
                    </SheetTitle>
                    <SheetDescription>
                      {selectedStudent.className} • {selectedStudent.admissionNo} • Parent: {selectedStudent.parentName}
                    </SheetDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <FeeStatusBadge status={selectedStudent.feeStatus} />
                  {selectedStudent.active ? (
                    <Badge variant="success">Active</Badge>
                  ) : (
                    <Badge variant="muted">Inactive</Badge>
                  )}
                  {selectedStudent.parentStatus === "pending" ? (
                    <Badge variant="warning">Guardian setup pending</Badge>
                  ) : null}
                  {selectedGrade ? <GradeBadge grade={selectedGrade} /> : null}
                </div>
              </SheetHeader>

              <Tabs defaultValue="overview">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="academics">Academics</TabsTrigger>
                  <TabsTrigger value="fees">Fees</TabsTrigger>
                  <TabsTrigger value="profile">Profile</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                        <CalendarCheck2 className="size-4" aria-hidden="true" />
                        Term 1 Attendance
                      </p>
                      <p className="mt-1 text-2xl font-bold tracking-[-0.02em] text-navy tabular-nums">
                        {selectedStudent.attendanceRate}%
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {selectedStudent.presentDays} Present • {selectedStudent.lateDays} Late
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5">
                      <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                        <GraduationCap className="size-4" aria-hidden="true" />
                        Latest Average
                      </p>
                      <p className="mt-1 text-2xl font-bold tracking-[-0.02em] text-navy tabular-nums">
                        {selectedStudent.averageScore}%
                      </p>
                      <p className="mt-0.5 text-[12px] text-muted-foreground">
                        {ordinal(selectedStudent.classPosition)} in {selectedStudent.className}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/60 p-3.5 sm:col-span-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                            <Wallet className="size-4" aria-hidden="true" />
                            Term 1 Fee Balance
                          </p>
                          <p className="mt-1 text-2xl font-bold tracking-[-0.02em] text-navy tabular-nums">
                            {formatNaira(selectedStudent.feeBalance)}
                          </p>
                        </div>
                        <FeeStatusBadge status={selectedStudent.feeStatus} />
                      </div>
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        {selectedStudent.feeStatus === "Paid"
                          ? "Settled — receipt available in the fee ledger."
                          : selectedStudent.feeStatus === "Overdue"
                            ? "Overdue invoice — send a payment reminder from Fees & Paystack."
                            : "Pending Paystack settlement."}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => handleDownloadReport(selectedStudent)}>
                      <Download className="size-4" aria-hidden="true" />
                      Report Card PDF
                    </Button>
                    <Button variant="outline" onClick={() => handleOpenEdit(selectedStudent)}>
                      <Pencil className="size-4" aria-hidden="true" />
                      Edit Details
                    </Button>
                    {selectedStudent.active ? (
                      <Button
                        variant="destructive-outline"
                        onClick={() => setDeactivateTarget(selectedStudent)}
                      >
                        <UserX className="size-4" aria-hidden="true" />
                        Deactivate
                      </Button>
                    ) : null}
                  </div>
                </TabsContent>

                <TabsContent value="academics" className="space-y-3">
                  <div className="rounded-xl border border-border bg-background/60 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Term 1 Report Card Snapshot
                    </p>
                    <div className="mt-3 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-3xl font-bold tracking-[-0.02em] text-navy tabular-nums">
                          {selectedStudent.averageScore}%
                        </p>
                        <p className="mt-0.5 text-[13px] text-muted-foreground">
                          {ordinal(selectedStudent.classPosition)} in {selectedStudent.className}
                        </p>
                      </div>
                      {selectedGrade ? (
                        <div className="text-right">
                          <p className="text-[11px] font-medium text-muted-foreground">Overall Grade</p>
                          <GradeBadge grade={selectedGrade} className="mt-1 text-sm" />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[13px] font-semibold text-navy">Attendance summary</p>
                    <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-emerald-soft/70 p-2">
                        <dt className="text-[11px] font-medium text-[#065f46]">Present</dt>
                        <dd className="text-lg font-bold text-[#065f46] tabular-nums">
                          {selectedStudent.presentDays}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-amber-soft/70 p-2">
                        <dt className="text-[11px] font-medium text-warning-foreground">Late</dt>
                        <dd className="text-lg font-bold text-warning-foreground tabular-nums">
                          {selectedStudent.lateDays}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-danger-soft/70 p-2">
                        <dt className="text-[11px] font-medium text-destructive">Absent</dt>
                        <dd className="text-lg font-bold text-destructive tabular-nums">
                          {selectedStudent.absentDays}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <Button variant="outline" className="w-full" onClick={() => handleDownloadReport(selectedStudent)}>
                    <Download className="size-4" aria-hidden="true" />
                    Download Report Card PDF
                  </Button>
                </TabsContent>

                <TabsContent value="fees" className="space-y-3">
                  <div className="rounded-xl border border-border bg-background/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[12px] font-medium text-muted-foreground">Term 1 Fee Balance</p>
                        <p className="mt-1 text-3xl font-bold tracking-[-0.02em] text-navy tabular-nums">
                          {formatNaira(selectedStudent.feeBalance)}
                        </p>
                      </div>
                      <FeeStatusBadge status={selectedStudent.feeStatus} />
                    </div>
                    <dl className="mt-4 space-y-2 border-t border-border pt-3 text-[13px]">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted-foreground">Fee plan</dt>
                        <dd className="text-right font-medium text-navy">{selectedStudent.feePlan}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted-foreground">Parent / Guardian</dt>
                        <dd className="text-right font-medium text-navy">{selectedStudent.parentName}</dd>
                      </div>
                    </dl>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setSelectedId(null);
                      navigate("/admin/fees");
                    }}
                  >
                    View Fee Ledger
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </Button>
                </TabsContent>

                <TabsContent value="profile" className="space-y-3">
                  <dl className="divide-y divide-border rounded-xl border border-border bg-background/60 px-4 text-[13px]">
                    {[
                      { label: "Admission No.", value: selectedStudent.admissionNo },
                      { label: "Class", value: selectedStudent.className },
                      { label: "Gender", value: selectedStudent.gender },
                      { label: "Parent / Guardian", value: selectedStudent.parentName },
                      { label: "Parent Phone", value: selectedStudent.parentPhone },
                      { label: "Parent Email", value: selectedStudent.parentEmail },
                      {
                        label: "Medical / Allergy Notes",
                        value: selectedStudent.medicalNotes || "None recorded",
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-start justify-between gap-4 py-3">
                        <dt className="text-muted-foreground">{row.label}</dt>
                        <dd className="max-w-[60%] text-right font-medium text-navy">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => handleOpenEdit(selectedStudent)}>
                      <Pencil className="size-4" aria-hidden="true" />
                      Edit Details
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => handleDownloadReport(selectedStudent)}
                    >
                      <Download className="size-4" aria-hidden="true" />
                      Report Card
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* ------------------------------------------------------------------ */}
      {/* 3-step Enroll dialog                                                */}
      {/* ------------------------------------------------------------------ */}
      <Dialog open={enrollOpen} onOpenChange={handleEnrollOpenChange}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]"
                aria-hidden="true"
              >
                <UserPlus className="size-5" />
              </span>
              <div>
                <DialogTitle>Enroll New Student</DialogTitle>
                <DialogDescription>
                  Step {enrollStep} of 3:{" "}
                  {enrollStep === 1
                    ? "Student Bio & Class"
                    : enrollStep === 2
                      ? "Guardian & Contact Details"
                      : "Fee Plan & Admission Summary"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* Progress */}
          <ol className="grid grid-cols-3 gap-2" aria-label="Enrollment progress">
            {(["Student Bio", "Guardian", "Fee Plan"] as const).map((label, index) => {
              const stepNumber = (index + 1) as EnrollStep;
              const complete = enrollStep > stepNumber;
              const current = enrollStep === stepNumber;
              return (
                <li
                  key={label}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[12px] font-semibold",
                    current
                      ? "border-primary/35 bg-emerald-soft text-[#065f46]"
                      : complete
                        ? "border-emerald/25 bg-white text-[#047857]"
                        : "border-border bg-muted/40 text-muted-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px]",
                      current
                        ? "bg-primary text-white"
                        : complete
                          ? "bg-emerald-soft text-[#047857]"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {complete ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : stepNumber}
                  </span>
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>

          <form onSubmit={enrollForm.handleSubmit((values) => enrollMutation.mutate(values))} noValidate>
            {enrollStep === 1 ? (
              <div className="animate-surface-enter space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-last-name">Surname</Label>
                    <Input
                      id="enroll-last-name"
                      placeholder="e.g. Ogunleye"
                      autoComplete="family-name"
                      aria-invalid={Boolean(enrollErrors.lastName)}
                      aria-describedby={enrollErrors.lastName ? "enroll-last-name-error" : undefined}
                      {...enrollForm.register("lastName")}
                    />
                    {enrollErrors.lastName ? (
                      <p id="enroll-last-name-error" role="alert" className="text-[12px] font-medium text-destructive">
                        {enrollErrors.lastName.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-first-name">First &amp; Middle Name</Label>
                    <Input
                      id="enroll-first-name"
                      placeholder="e.g. Damilola Grace"
                      autoComplete="given-name"
                      aria-invalid={Boolean(enrollErrors.firstName)}
                      aria-describedby={enrollErrors.firstName ? "enroll-first-name-error" : undefined}
                      {...enrollForm.register("firstName")}
                    />
                    {enrollErrors.firstName ? (
                      <p id="enroll-first-name-error" role="alert" className="text-[12px] font-medium text-destructive">
                        {enrollErrors.firstName.message}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-class">Assign Class</Label>
                    <Controller
                      control={enrollForm.control}
                      name="className"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger
                            id="enroll-class"
                            aria-invalid={Boolean(enrollErrors.className)}
                            aria-label="Assign class"
                          >
                            <SelectValue placeholder="Choose class" />
                          </SelectTrigger>
                          <SelectContent>
                            {STUDENT_CLASSES.map((name) => (
                              <SelectItem key={name} value={name}>
                                {name} — {formatNaira(CLASS_FEE[name] ?? 125000)}/term
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-gender">Gender</Label>
                    <Controller
                      control={enrollForm.control}
                      name="gender"
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger id="enroll-gender" aria-label="Gender">
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Female">Female</SelectItem>
                            <SelectItem value="Male">Male</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {enrollStep === 2 ? (
              <div className="animate-surface-enter space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="enroll-parent-name">Parent / Guardian Name</Label>
                  <Input
                    id="enroll-parent-name"
                    placeholder="e.g. Mrs. Funke Ogunleye"
                    aria-invalid={Boolean(enrollErrors.parentName)}
                    aria-describedby={enrollErrors.parentName ? "enroll-parent-name-error" : undefined}
                    {...enrollForm.register("parentName")}
                  />
                  {enrollErrors.parentName ? (
                    <p id="enroll-parent-name-error" role="alert" className="text-[12px] font-medium text-destructive">
                      {enrollErrors.parentName.message}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-parent-phone">Parent Phone (WhatsApp / SMS)</Label>
                    <Input
                      id="enroll-parent-phone"
                      type="tel"
                      inputMode="tel"
                      placeholder="0803 000 0000"
                      aria-invalid={Boolean(enrollErrors.parentPhone)}
                      aria-describedby={enrollErrors.parentPhone ? "enroll-parent-phone-error" : undefined}
                      {...enrollForm.register("parentPhone")}
                    />
                    {enrollErrors.parentPhone ? (
                      <p
                        id="enroll-parent-phone-error"
                        role="alert"
                        className="text-[12px] font-medium text-destructive"
                      >
                        {enrollErrors.parentPhone.message}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="enroll-parent-email">Parent Email (Receipts)</Label>
                    <Input
                      id="enroll-parent-email"
                      type="email"
                      inputMode="email"
                      placeholder="parent@example.com"
                      aria-invalid={Boolean(enrollErrors.parentEmail)}
                      aria-describedby={enrollErrors.parentEmail ? "enroll-parent-email-error" : undefined}
                      {...enrollForm.register("parentEmail")}
                    />
                    {enrollErrors.parentEmail ? (
                      <p
                        id="enroll-parent-email-error"
                        role="alert"
                        className="text-[12px] font-medium text-destructive"
                      >
                        {enrollErrors.parentEmail.message}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="enroll-medical">Medical / Allergy Notes (Optional)</Label>
                  <Textarea
                    id="enroll-medical"
                    rows={3}
                    placeholder="e.g. Mild peanut allergy — inhaler kept with class teacher"
                    aria-invalid={Boolean(enrollErrors.medicalNotes)}
                    aria-describedby={enrollErrors.medicalNotes ? "enroll-medical-error" : undefined}
                    {...enrollForm.register("medicalNotes")}
                  />
                  {enrollErrors.medicalNotes ? (
                    <p id="enroll-medical-error" role="alert" className="text-[12px] font-medium text-destructive">
                      {enrollErrors.medicalNotes.message}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {enrollStep === 3 ? (
              <div className="animate-surface-enter space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="enroll-fee-plan">Term 1 Fee Plan</Label>
                  <Controller
                    control={enrollForm.control}
                    name="feePlan"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="enroll-fee-plan" aria-label="Term 1 fee plan">
                          <SelectValue placeholder="Choose a fee plan" />
                        </SelectTrigger>
                        <SelectContent>
                          {FEE_PLANS.map((plan) => {
                            const total = plan === "Day Student + School Bus" ? tuition + BUS_FEE : tuition;
                            return (
                              <SelectItem key={plan} value={plan}>
                                {plan} ({formatNaira(total)})
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="rounded-xl border border-border bg-background/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Admission Summary
                  </p>
                  <p className="mt-2 text-[15px] font-semibold text-navy">
                    {(enrollValues.firstName || "Student").trim()} {(enrollValues.lastName || "Surname").trim()} •{" "}
                    {enrollValues.className}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">
                    Guardian: {enrollValues.parentName || "Guardian"} • {enrollValues.parentPhone || "Phone"}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                    <span className="text-[13px] text-muted-foreground">Term 1 invoice</span>
                    <span className="text-[15px] font-bold text-navy tabular-nums">{formatNaira(planTotal)}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-muted-foreground">
                    A Pending invoice is generated automatically. Payment is only marked Paid after Paystack webhook
                    verification.
                  </p>
                </div>
              </div>
            ) : null}

            <DialogFooter className="mt-5">
              {enrollStep === 1 ? (
                <>
                  <Button type="button" variant="outline" onClick={() => handleEnrollOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={goNext}>
                    Next: Guardian Details
                  </Button>
                </>
              ) : enrollStep === 2 ? (
                <>
                  <Button type="button" variant="outline" onClick={() => setEnrollStep(1)}>
                    Back
                  </Button>
                  <Button type="button" onClick={goNext}>
                    Next: Fee Plan
                  </Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => setEnrollStep(2)}>
                    Back
                  </Button>
                  <Button type="submit" disabled={enrollMutation.isPending}>
                    {enrollMutation.isPending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Enrolling...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        Enroll Student
                      </>
                    )}
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Edit student dialog                                                 */}
      {/* ------------------------------------------------------------------ */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => (open ? undefined : setEditTarget(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Student Details</DialogTitle>
            <DialogDescription>
              {editTarget ? `${editTarget.firstName} ${editTarget.lastName} • ${editTarget.admissionNo}` : ""}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit((values) => {
              if (editTarget) updateMutation.mutate({ id: editTarget.id, values });
            })}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="edit-class">Class</Label>
              <Controller
                control={editForm.control}
                name="className"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="edit-class" aria-label="Class">
                      <SelectValue placeholder="Choose class" />
                    </SelectTrigger>
                    <SelectContent>
                      {STUDENT_CLASSES.map((name) => (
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
              <Label htmlFor="edit-guardian">Guardian Name</Label>
              <Input
                id="edit-guardian"
                aria-invalid={Boolean(editForm.formState.errors.parentName)}
                {...editForm.register("parentName")}
              />
              {editForm.formState.errors.parentName ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {editForm.formState.errors.parentName.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-phone">Guardian Phone</Label>
              <Input
                id="edit-phone"
                type="tel"
                aria-invalid={Boolean(editForm.formState.errors.parentPhone)}
                {...editForm.register("parentPhone")}
              />
              {editForm.formState.errors.parentPhone ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {editForm.formState.errors.parentPhone.message}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Deactivate confirmation dialog                                      */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={Boolean(deactivateTarget)}
        onOpenChange={(open) => (open ? undefined : setDeactivateTarget(null))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-danger-soft text-destructive" aria-hidden="true">
              <UserX className="size-5" />
            </div>
            <DialogTitle>Deactivate Student?</DialogTitle>
            <DialogDescription>
              {deactivateTarget
                ? `This pauses portal access and future term invoices for ${deactivateTarget.firstName} ${deactivateTarget.lastName}. Historical grades and receipts remain archived.`
                : "This pauses portal access and future term invoices for this student. Historical grades and receipts remain archived."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeactivateTarget(null)}>
              Keep Active
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={activeMutation.isPending}
              onClick={() => {
                if (deactivateTarget) activeMutation.mutate({ id: deactivateTarget.id, active: false });
              }}
            >
              {activeMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Deactivating...
                </>
              ) : (
                "Confirm Deactivate"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

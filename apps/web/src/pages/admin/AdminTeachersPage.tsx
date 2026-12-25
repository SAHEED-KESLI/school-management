import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  UserCheck,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { mockApi, STUDENT_CLASSES, SUBJECT_OPTIONS } from "@/lib/mock";
import { formatNaira } from "@/lib/utils";
import type { ClassRoom, Teacher } from "@/types";

/* -------------------------------------------------------------------------- */
/* Schemas                                                                    */
/* -------------------------------------------------------------------------- */

const addTeacherSchema = z.object({
  fullName: z.string().trim().min(3, "Enter the teacher's full name."),
  email: z.string().trim().min(1, "School email is required.").email("Enter a valid email address."),
  salary: z
    .string()
    .trim()
    .min(1, "Enter the monthly gross salary in Naira.")
    .refine((value) => {
      const amount = Number(value.replace(/,/g, ""));
      return Number.isFinite(amount) && amount >= 50000;
    }, "Salary must be at least ₦50,000.")
    .refine((value) => Number(value.replace(/,/g, "")) <= 5_000_000, "Salary looks too high — please check."),
  primarySubject: z.enum(SUBJECT_OPTIONS),
  assignedClass: z.string(),
});

type AddTeacherValues = z.infer<typeof addTeacherSchema>;

const createClassSchema = z.object({
  name: z.string().trim().min(2, "Class name must be at least 2 characters.").max(30, "Keep the class name under 30 characters."),
  level: z.enum(["Primary", "Junior", "Senior"]),
  classTeacherId: z.string().min(1, "Choose a class teacher."),
});

type CreateClassValues = z.infer<typeof createClassSchema>;

const assignTeacherSchema = z.object({
  className: z.string().min(1, "Choose a class."),
  subject: z.enum(SUBJECT_OPTIONS),
  teacherId: z.string().min(1, "Choose a teacher."),
  makeClassTeacher: z.boolean(),
});

type AssignTeacherValues = z.infer<typeof assignTeacherSchema>;

const ADD_TEACHER_DEFAULTS: AddTeacherValues = {
  fullName: "",
  email: "",
  salary: "",
  primarySubject: "Mathematics",
  assignedClass: "none",
};

const CREATE_CLASS_DEFAULTS: CreateClassValues = {
  name: "",
  level: "Junior",
  classTeacherId: "",
};

const ASSIGN_DEFAULTS: AssignTeacherValues = {
  className: "JSS 2A",
  subject: "Basic Science",
  teacherId: "",
  makeClassTeacher: false,
};

export default function AdminTeachersPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const teachersQuery = useQuery({ queryKey: ["teachers"], queryFn: () => mockApi.listTeachers() });
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: () => mockApi.listClasses() });
  const overviewQuery = useQuery({
    queryKey: ["school-overview"],
    queryFn: () => mockApi.getSchoolOverview(),
    staleTime: 60_000,
  });

  const [tab, setTab] = useState<"teachers" | "classes">("teachers");
  const [addTeacherOpen, setAddTeacherOpen] = useState(false);
  const [showSalaryInput, setShowSalaryInput] = useState(false);
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  // Salaries are fetched per-teacher on demand and never come from listTeachers().
  const [salaryValues, setSalaryValues] = useState<Record<string, number>>({});
  const [visibleSalaries, setVisibleSalaries] = useState<Record<string, boolean>>({});
  const [loadingSalaryId, setLoadingSalaryId] = useState<string | null>(null);

  const teachers = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data]);
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  const teacherById = useMemo(() => {
    const map = new Map<string, Teacher>();
    for (const teacher of teachers) map.set(teacher.id, teacher);
    return map;
  }, [teachers]);

  const teacherName = (id: string) => teacherById.get(id)?.name ?? "Unassigned";

  const teacherStatusVariant = (status: string): "success" | "warning" | "muted" => {
    if (status === "Active") return "success";
    if (status === "Pending setup") return "warning";
    return "muted";
  };

  /* ---- Forms ---- */
  const addForm = useForm<AddTeacherValues>({
    resolver: zodResolver(addTeacherSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: ADD_TEACHER_DEFAULTS,
  });

  const createForm = useForm<CreateClassValues>({
    resolver: zodResolver(createClassSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: CREATE_CLASS_DEFAULTS,
  });

  const assignForm = useForm<AssignTeacherValues>({
    resolver: zodResolver(assignTeacherSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: ASSIGN_DEFAULTS,
  });

  /* ---- Mutations ---- */
  const addTeacherMutation = useMutation({
    mutationFn: (values: AddTeacherValues) =>
      mockApi.addTeacher({
        fullName: values.fullName,
        email: values.email,
        salary: Number(values.salary.replace(/,/g, "")),
        primarySubject: values.primarySubject,
        assignedClass: values.assignedClass === "none" ? null : values.assignedClass,
      }),
    onSuccess: (created) => {
      queryClient.setQueryData<Teacher[]>(["teachers"], (previous) => [...(previous ?? []), created]);
      queryClient.invalidateQueries({ queryKey: ["classes"] });
      setAddTeacherOpen(false);
      setShowSalaryInput(false);
      addForm.reset(ADD_TEACHER_DEFAULTS);
      toast({
        title: "Teacher added — invitation sent",
        description: `${created.name} was added and a profile setup link was emailed to ${created.email}. They will appear as "Pending setup" until they complete their profile.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not add teacher",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const createClassMutation = useMutation({
    mutationFn: (values: CreateClassValues) => mockApi.createClass(values),
    onSuccess: (created) => {
      queryClient.setQueryData<ClassRoom[]>(["classes"], (previous) => [...(previous ?? []), created]);
      queryClient.invalidateQueries({ queryKey: ["classes"] });
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
      setCreateClassOpen(false);
      createForm.reset(CREATE_CLASS_DEFAULTS);
      toast({
        title: "Class created",
        description: `${created.name} was created with ${teacherName(created.classTeacherId)} as class teacher.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not create class",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const assignMutation = useMutation({
    mutationFn: (values: AssignTeacherValues) => mockApi.assignTeacher(values),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData<ClassRoom[]>(["classes"], (previous) =>
        (previous ?? []).map((item) => (item.name === updated.name ? updated : item)),
      );
      queryClient.invalidateQueries({ queryKey: ["classes"] });
      queryClient.invalidateQueries({ queryKey: ["teachers"] });
      setAssignOpen(false);
      assignForm.reset(ASSIGN_DEFAULTS);
      toast({
        title: "Class assignment saved",
        description: `${variables.subject} for ${variables.className} assigned to ${teacherName(variables.teacherId)}.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not save assignment",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  /* ---- Handlers ---- */
  const openAddTeacher = () => {
    setShowSalaryInput(false);
    addForm.reset(ADD_TEACHER_DEFAULTS);
    setAddTeacherOpen(true);
  };

  const openCreateClass = () => {
    createForm.reset({
      ...CREATE_CLASS_DEFAULTS,
      classTeacherId: teachers[0]?.id ?? "",
    });
    setCreateClassOpen(true);
  };

  const openAssign = (className?: string) => {
    assignForm.reset({
      ...ASSIGN_DEFAULTS,
      className: className ?? classes[0]?.name ?? "JSS 2A",
      teacherId: teachers[0]?.id ?? "",
    });
    setAssignOpen(true);
  };

  const toggleSalary = async (teacher: Teacher) => {
    const alreadyLoaded = salaryValues[teacher.id] !== undefined;
    if (alreadyLoaded) {
      setVisibleSalaries((previous) => ({ ...previous, [teacher.id]: !previous[teacher.id] }));
      return;
    }
    setLoadingSalaryId(teacher.id);
    try {
      const salary = await mockApi.getTeacherSalary(teacher.id, user?.role ?? "admin");
      setSalaryValues((previous) => ({ ...previous, [teacher.id]: salary }));
      setVisibleSalaries((previous) => ({ ...previous, [teacher.id]: true }));
    } catch (error) {
      toast({
        title: "Salary unavailable",
        description: error instanceof Error ? error.message : "Could not load salary record.",
        variant: "error",
      });
    } finally {
      setLoadingSalaryId(null);
    }
  };

  const renderSalaryCell = (teacher: Teacher) => {
    const loading = loadingSalaryId === teacher.id;
    const visible = Boolean(visibleSalaries[teacher.id]);
    const value = salaryValues[teacher.id];
    return (
      <div className="flex items-center gap-1.5">
        <span className="min-w-24 text-[13px] font-semibold text-navy tabular-nums">
          {loading ? (
            <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Loading salary" />
          ) : visible && value !== undefined ? (
            formatNaira(value)
          ) : (
            <span aria-label="Salary hidden">₦••••••</span>
          )}
        </span>
        <button
          type="button"
          onClick={() => void toggleSalary(teacher)}
          disabled={loading}
          aria-label={visible ? `Hide salary for ${teacher.name}` : `Show salary for ${teacher.name}`}
          aria-pressed={visible}
          className="transition-state flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-navy focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        >
          {visible ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
        </button>
      </div>
    );
  };

  const addErrors = addForm.formState.errors;
  const createErrors = createForm.formState.errors;
  const assignErrors = assignForm.formState.errors;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teachers & Classes"
        description="Manage teaching staff, private payroll, class teachers and subject allocations."
        actions={
          <Button type="button" onClick={openAddTeacher}>
            <Plus className="size-4" aria-hidden="true" />
            Add Teacher
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as "teachers" | "classes")}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="teachers" className="flex-1 sm:flex-none">
            <Users aria-hidden="true" />
            Teachers ({overviewQuery.data?.teachers ?? 30})
          </TabsTrigger>
          <TabsTrigger value="classes" className="flex-1 sm:flex-none">
            <BookOpen aria-hidden="true" />
            Classes &amp; Subjects ({overviewQuery.data?.classes ?? 18})
          </TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* Teachers tab                                                      */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="teachers">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy">Teaching Staff</h2>
                <p className="text-[13px] text-muted-foreground">
                  {teachers.length} staff records loaded for Term 1
                </p>
              </div>
              <Badge variant="warning">
                <Lock aria-hidden="true" />
                Salaries Private (Admin Only)
              </Badge>
            </div>

            {teachersQuery.isLoading ? (
              <ListSkeleton rows={5} />
            ) : teachersQuery.isError ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <AlertTitle>Could not load teachers</AlertTitle>
                    <AlertDescription>Check your connection and try again.</AlertDescription>
                  </div>
                  <Button variant="outline" onClick={() => teachersQuery.refetch()}>
                    <RefreshCw className="size-4" aria-hidden="true" />
                    Retry
                  </Button>
                </div>
              </Alert>
            ) : teachers.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No teachers yet"
                description="Add the first teacher to start building class and subject allocations."
                action={
                  <Button onClick={openAddTeacher}>
                    <Plus className="size-4" aria-hidden="true" />
                    Add Teacher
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
                        <TableHead>Teacher</TableHead>
                        <TableHead>Primary Subject</TableHead>
                        <TableHead>Class Teacher</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead>Monthly Salary</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teachers.map((teacher) => (
                        <TableRow key={teacher.id}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <span
                                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] font-semibold text-navy"
                                aria-hidden="true"
                              >
                                {teacher.initials}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-navy">{teacher.name}</p>
                                <p className="truncate text-[12px] text-muted-foreground">{teacher.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-navy">{teacher.primarySubject}</span>
                              {teacher.subjects.length > 1 ? (
                                <span className="text-[12px] text-muted-foreground">
                                  +{teacher.subjects.length - 1} more
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell>
                            {teacher.classTeacherOf ? (
                              <Badge variant="navy">{teacher.classTeacherOf}</Badge>
                            ) : (
                              <span className="text-[13px] text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={teacherStatusVariant(teacher.status)}>{teacher.status}</Badge>
                          </TableCell>
                          <TableCell>{renderSalaryCell(teacher)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile stacked cards */}
                <ul className="space-y-2.5 md:hidden">
                  {teachers.map((teacher) => (
                    <li key={teacher.id} className="rounded-xl border border-border bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[12px] font-semibold text-navy"
                            aria-hidden="true"
                          >
                            {teacher.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-navy">{teacher.name}</p>
                            <p className="truncate text-[12px] text-muted-foreground">{teacher.email}</p>
                          </div>
                        </div>
                        <Badge variant={teacherStatusVariant(teacher.status)}>{teacher.status}</Badge>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-[12px]">
                        <div>
                          <dt className="text-muted-foreground">Primary Subject</dt>
                          <dd className="mt-0.5 font-semibold text-navy">{teacher.primarySubject}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Class Teacher</dt>
                          <dd className="mt-0.5 font-semibold text-navy">
                            {teacher.classTeacherOf ?? "Not assigned"}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-background/70 px-3 py-1.5">
                        <span className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
                          <Lock className="size-3.5" aria-hidden="true" />
                          Monthly Salary
                        </span>
                        {renderSalaryCell(teacher)}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* Classes tab                                                       */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="classes" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-navy">Classes &amp; Subjects</h2>
              <p className="text-[13px] text-muted-foreground">
                Assign class teachers and subject teachers across the school.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => openAssign()}>
                <UserCheck className="size-4" aria-hidden="true" />
                Assign Teacher
              </Button>
              <Button type="button" onClick={openCreateClass}>
                <Plus className="size-4" aria-hidden="true" />
                Create Class
              </Button>
            </div>
          </div>

          {classesQuery.isLoading ? (
            <Card className="p-4 sm:p-5">
              <ListSkeleton rows={3} />
            </Card>
          ) : classesQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Could not load classes</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => classesQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : classes.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No classes configured"
              description="Create a class and assign a class teacher to start allocating subjects."
              action={
                <Button onClick={openCreateClass}>
                  <Plus className="size-4" aria-hidden="true" />
                  Create Class
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {classes.map((cls) => (
                <Card key={cls.id} className="flex flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[17px] font-bold tracking-[-0.01em] text-navy">{cls.name}</h3>
                      <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
                        {cls.level} School • {cls.studentCount} Students
                      </p>
                    </div>
                    <Badge variant="success">Active</Badge>
                  </div>

                  <p className="mt-3 flex items-center gap-1.5 text-[13px] text-navy">
                    <GraduationCap className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span>
                      Class Teacher:{" "}
                      <span className="font-semibold">
                        {cls.classTeacherId ? teacherName(cls.classTeacherId) : "Unassigned"}
                      </span>
                    </span>
                  </p>

                  <div className="mt-3 border-t border-border pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      Subjects &amp; Teachers
                    </p>
                    {cls.subjects.length === 0 ? (
                      <p className="mt-2 text-[13px] text-muted-foreground">No subjects assigned yet.</p>
                    ) : (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {cls.subjects.map((entry) => (
                          <li
                            key={`${cls.id}-${entry.subject}`}
                            className="rounded-md border border-border bg-background/70 px-2 py-1 text-[12px] text-muted-foreground"
                          >
                            <span className="font-semibold text-navy">{entry.subject}</span> ({teacherName(entry.teacherId)})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full"
                    onClick={() => openAssign(cls.name)}
                  >
                    Assign Subject Teacher
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ------------------------------------------------------------------ */}
      {/* Add Teacher dialog                                                  */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={addTeacherOpen}
        onOpenChange={(open) => {
          setAddTeacherOpen(open);
          if (!open) {
            setShowSalaryInput(false);
            addForm.reset(ADD_TEACHER_DEFAULTS);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]"
                aria-hidden="true"
              >
                <Plus className="size-5" />
              </span>
              <div>
                <DialogTitle>Add New Teacher</DialogTitle>
                <DialogDescription>
                  Create a teaching staff record. Salary is private and visible to admin only.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form onSubmit={addForm.handleSubmit((values) => addTeacherMutation.mutate(values))} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="teacher-name">Full Name</Label>
              <Input
                id="teacher-name"
                placeholder="e.g. Mrs. Ngozi Okafor"
                aria-invalid={Boolean(addErrors.fullName)}
                {...addForm.register("fullName")}
              />
              {addErrors.fullName ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {addErrors.fullName.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacher-email">School Email</Label>
              <Input
                id="teacher-email"
                type="email"
                inputMode="email"
                placeholder="firstname.lastname@lighthouse.ng"
                aria-invalid={Boolean(addErrors.email)}
                {...addForm.register("email")}
              />
              {addErrors.email ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {addErrors.email.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="teacher-salary">
                Monthly Gross Salary (₦ — Private)
              </Label>
              <div className="relative">
                <Input
                  id="teacher-salary"
                  type={showSalaryInput ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g. 450000"
                  className="pr-12 tracking-[0.06em] placeholder:tracking-normal"
                  aria-invalid={Boolean(addErrors.salary)}
                  {...addForm.register("salary")}
                />
                <button
                  type="button"
                  onClick={() => setShowSalaryInput((value) => !value)}
                  aria-label={showSalaryInput ? "Hide salary" : "Show salary"}
                  aria-pressed={showSalaryInput}
                  className="transition-state absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showSalaryInput ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
                </button>
              </div>
              {addErrors.salary ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {addErrors.salary.message}
                </p>
              ) : (
                <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
                  <Lock className="size-3" aria-hidden="true" />
                  Stored privately; never returned in the teacher list API.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="teacher-subject">Primary Subject</Label>
                <Controller
                  control={addForm.control}
                  name="primarySubject"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="teacher-subject" aria-label="Primary subject">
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
              <div className="space-y-1.5">
                <Label htmlFor="teacher-class">Assigned Class (Optional)</Label>
                <Controller
                  control={addForm.control}
                  name="assignedClass"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="teacher-class" aria-label="Assigned class">
                        <SelectValue placeholder="Not assigned yet" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Not assigned yet</SelectItem>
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
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAddTeacherOpen(false);
                  setShowSalaryInput(false);
                  addForm.reset(ADD_TEACHER_DEFAULTS);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addTeacherMutation.isPending}>
                {addTeacherMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  "Save Teacher"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Create Class dialog                                                 */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={createClassOpen}
        onOpenChange={(open) => {
          setCreateClassOpen(open);
          if (!open) createForm.reset(CREATE_CLASS_DEFAULTS);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Class</DialogTitle>
            <DialogDescription>Add a new class and assign its class teacher.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={createForm.handleSubmit((values) => createClassMutation.mutate(values))}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="class-name">Class Name</Label>
              <Input
                id="class-name"
                placeholder="e.g. JSS 2B"
                aria-invalid={Boolean(createErrors.name)}
                {...createForm.register("name")}
              />
              {createErrors.name ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {createErrors.name.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-level">Level</Label>
              <Controller
                control={createForm.control}
                name="level"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="class-level" aria-label="Class level">
                      <SelectValue placeholder="Choose level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Primary">Primary</SelectItem>
                      <SelectItem value="Junior">Junior</SelectItem>
                      <SelectItem value="Senior">Senior</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-teacher">Class Teacher</Label>
              <Controller
                control={createForm.control}
                name="classTeacherId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="class-teacher"
                      aria-label="Class teacher"
                      aria-invalid={Boolean(createErrors.classTeacherId)}
                    >
                      <SelectValue placeholder="Choose class teacher" />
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
              {createErrors.classTeacherId ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {createErrors.classTeacherId.message}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateClassOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createClassMutation.isPending}>
                {createClassMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Creating...
                  </>
                ) : (
                  "Save Class"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------------ */}
      {/* Assign Teacher dialog                                               */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={assignOpen}
        onOpenChange={(open) => {
          setAssignOpen(open);
          if (!open) assignForm.reset(ASSIGN_DEFAULTS);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Class &amp; Subject</DialogTitle>
            <DialogDescription>Assign a teacher to a subject, or make them the class teacher.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={assignForm.handleSubmit((values) => assignMutation.mutate(values))}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="assign-class">Assigned Class</Label>
              <Controller
                control={assignForm.control}
                name="className"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="assign-class" aria-label="Assigned class">
                      <SelectValue placeholder="Choose class" />
                    </SelectTrigger>
                    <SelectContent>
                      {[...new Set([...STUDENT_CLASSES, ...classes.map((cls) => cls.name)])].map((name) => (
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
              <Label htmlFor="assign-subject">Subject</Label>
              <Controller
                control={assignForm.control}
                name="subject"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="assign-subject" aria-label="Subject">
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
            <div className="space-y-1.5">
              <Label htmlFor="assign-teacher">Teacher</Label>
              <Controller
                control={assignForm.control}
                name="teacherId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="assign-teacher"
                      aria-label="Teacher"
                      aria-invalid={Boolean(assignErrors.teacherId)}
                    >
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
            </div>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/70 px-3.5 py-2.5">
              <div>
                <Label htmlFor="assign-class-teacher" className="cursor-pointer">
                  Make Class Teacher
                </Label>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  Sets this teacher as the homeroom teacher for the class.
                </p>
              </div>
              <Controller
                control={assignForm.control}
                name="makeClassTeacher"
                render={({ field }) => (
                  <Switch
                    id="assign-class-teacher"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-label="Make class teacher"
                  />
                )}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAssignOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={assignMutation.isPending}>
                {assignMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  "Save Assignment"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

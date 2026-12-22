import { useState, useEffect } from "react";
import {
  Plus,
  Building,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Loader2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listSchoolsRequest, createSchoolRequest } from "@/api/auth";
import type { School, CreateSchoolPayload } from "@/api/auth";

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "success" | "muted"> = {
    active: "success",
    inactive: "muted",
  };
  return (
    <Badge variant={variants[status] ?? "muted"}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
}

export default function SchoolManagementPage() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openDeactivate, setOpenDeactivate] = useState(false);
  const [deactivateId, setDeactivateId] = useState<string | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting: formIsSubmitting },
  } = useForm<CreateSchoolPayload>({
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { name: "", location: "" },
  });

  useEffect(() => {
    let mounted = true;
    listSchoolsRequest()
      .then((list) => {
        if (mounted) setSchools(list);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Failed to load schools.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const onCreateSubmit = async (values: CreateSchoolPayload) => {
    setError(null);
    setCreatingId("new");
    try {
      const created = await createSchoolRequest(values);
      setLastCreated(created.name);
      reset({ name: "", location: "" });
      setOpenCreate(false);
      const refreshed = await listSchoolsRequest();
      setSchools(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create school.");
    } finally {
      setCreatingId(null);
    }
  };

  const handleDeactivate = async (id: string) => {
    setDeactivatingId(id);
    try {
      // TODO: Replace with real API - Phase Backend
      await new Promise((resolve) => setTimeout(resolve, 600));
      setSchools((prev) => prev.map((s) => (s.id === id ? { ...s, status: "inactive" } : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to deactivate school.");
    } finally {
      setDeactivatingId(null);
      setOpenDeactivate(false);
      setDeactivateId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Schools</h1>
            <Button variant="outline" size="sm" disabled>
              <Plus className="size-4" />
              Add school
            </Button>
          </div>
          <div className="space-y-2">
            <TableBody>
              {[1, 2, 3].map((i) => (
                <TableRow key={i}>
                  <TableCell className="h-20"><Skeleton className="h-10 w-32" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-32" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-16" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-16" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-24" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-white p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Schools</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Manage school profiles across your organization.
            </p>
          </div>
          <Button onClick={() => setOpenCreate(true)} className="whitespace-nowrap">
            <Plus className="size-4 mr-2" />
            Add school
          </Button>
        </div>

        {error ? (
          <div className="mb-4 rounded-lg border border-destructive bg-danger-soft p-3 flex items-start gap-3">
            <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
            <div className="text-sm text-destructive">{error}</div>
          </div>
        ) : null}

        {lastCreated ? (
          <div className="mb-4 rounded-lg border border-emerald bg-emerald-soft p-3 flex items-start gap-3">
            <CheckCircle2 className="size-5 text-[#047857]" aria-hidden="true" />
            <div className="text-sm text-[#047857]">
              School <span className="font-semibold">{lastCreated}</span> created.
            </div>
          </div>
        ) : null}

        {schools.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4" aria-hidden="true">
              <Building className="size-6" />
            </div>
            <h2 className="text-lg font-semibold text-navy">No schools yet</h2>
            <p className="mt-1 text-[13px] text-muted-foreground max-w-sm">
              Add your first school to get started.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>School name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-center">Admins</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schools.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell className="w-48">
                      <div className="flex items-center gap-2">
                        <Building className="size-4 text-muted-foreground" aria-hidden="true" />
                        <p className="text-sm font-medium text-foreground">{school.name}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-foreground">{school.location}</TableCell>
                    <TableCell className="text-center text-sm text-foreground">{school.adminCount}</TableCell>
                    <TableCell className="text-center">
                      <StatusBadge status={school.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeactivateId(school.id);
                            setOpenDeactivate(true);
                          }}
                          className="text-destructive hover:bg-danger-soft"
                          disabled={deactivatingId === school.id}
                        >
                          {deactivatingId === school.id ? (
                            <Loader2 className="size-4" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Create School Sheet */}
      <Sheet open={openCreate} onOpenChange={setOpenCreate}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Add school</SheetTitle>
            <SheetDescription>
              Enter the school name and location to create a new school profile.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit(onCreateSubmit)} noValidate className="space-y-4 p-4 sm:p-6">
            <div className="space-y-1.5">
              <Label htmlFor="school-name">School name</Label>
              <Input
                id="school-name"
                type="text"
                autoComplete="off"
                placeholder="Lighthouse Schools — Victoria Island"
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "school-name-error" : undefined}
              />
              {errors.name ? (
                <p id="school-name-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {errors.name.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="school-location">Location</Label>
              <Input
                id="school-location"
                type="text"
                autoComplete="off"
                placeholder="Victoria Island, Lagos"
                {...register("location")}
                aria-invalid={Boolean(errors.location)}
                aria-describedby={errors.location ? "school-location-error" : undefined}
              />
              {errors.location ? (
                <p id="school-location-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {errors.location.message}
                </p>
              ) : null}
            </div>
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingId === "new" || formIsSubmitting}>
                {creatingId === "new" || formIsSubmitting ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Creating…
                  </>
                ) : (
                  <>
                    <Plus className="size-4 mr-2" />
                    Add school
                  </>
                )}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Deactivate Confirmation Dialog */}
      <Dialog open={openDeactivate} onOpenChange={(open) => {
        if (!open) setOpenDeactivate(false);
        if (!open) setDeactivateId(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate school?</DialogTitle>
            <DialogDescription>
              Deactivating this school will prevent users from signing in. This action can be reversed by a super admin.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpenDeactivate(false)}>
              Keep school
            </Button>
            <Button
              onClick={() => handleDeactivate(deactivateId!)}
              disabled={deactivatingId === deactivateId}
              className="text-destructive"
            >
              {deactivatingId === deactivateId ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Deactivating…
                </>
              ) : (
                <>
                  <Trash2 className="size-4 mr-2" />
                  Deactivate school
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

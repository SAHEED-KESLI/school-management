import { useState, useEffect } from "react";
import {
  Plus,
  Mail,
  Users,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button,
} from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  inviteRequest,
  listInvitationsRequest,
  listSchoolsRequest,
  revokeInvitationRequest,
} from "@/api/auth";
import type { InvitePayload, InvitationItem } from "@/api/auth";

const inviteSchema = z.object({
  email: z.string().trim().min(1, "Email address is required.").email("Enter a valid email address."),
  role: z.string().min(1, "Select a role."),
});

type InviteValues = z.infer<typeof inviteSchema>;

const INVITE_ROLE_OPTIONS: { value: "teacher" | "parent" | "student"; label: string }[] = [
  { value: "teacher", label: "Teacher" },
  { value: "parent", label: "Parent" },
  { value: "student", label: "Student" },
];

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "warning" | "success" | "muted"> = {
    pending: "warning",
    accepted: "success",
    expired: "muted",
    revoked: "muted",
  };
  const label =
    status === "accepted"
      ? "Profile set up"
      : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <Badge variant={variants[status] ?? "muted"}>{label}</Badge>
  );
}

export default function InvitationManagementPage() {
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openInvite, setOpenInvite] = useState(false);
  const [openRevoke, setOpenRevoke] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [schoolId, setSchoolId] = useState<string>("");

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting: formIsSubmitting },
  } = useForm<InviteValues>({
    resolver: zodResolver(inviteSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { email: "", role: "" },
  });

  useEffect(() => {
    let mounted = true;
    listInvitationsRequest()
      .then((list) => {
        if (mounted) setInvitations(list);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Failed to load invitations.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    listSchoolsRequest()
      .then((list) => {
        if (mounted) setSchoolId(list[0]?.id ?? "");
      })
      .catch(() => {
        // Backend falls back to the admin's school when schoolId is empty.
      });
    return () => {
      mounted = false;
    };
  }, []);

  const onInviteSubmit = async (values: InviteValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const payload: InvitePayload = {
        email: values.email,
        role: values.role as "teacher" | "parent" | "student",
        schoolId,
      };
      const result = await inviteRequest(payload);
      setLastSent(values.email);
      setLastInviteUrl(
        result.inviteUrl ??
          (result.token ? `${window.location.origin}/invite/${result.token}` : null),
      );
      reset({ email: "", role: "" });
      setOpenInvite(false);
      // Refresh list
      const refreshed = await listInvitationsRequest();
      setInvitations(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    try {
      await revokeInvitationRequest(id);
      setInvitations((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke invitation.");
    } finally {
      setRevokingId(null);
      setOpenRevoke(false);
      setRevokeId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Invitations</h1>
            <Button variant="outline" size="sm" disabled>
              <Plus className="size-4" />
              Invite user
            </Button>
          </div>
          <div className="space-y-2">
            <TableBody>
              {[1, 2, 3].map((i) => (
                <TableRow key={i}>
                  <TableCell className="h-20"><Skeleton className="h-10 w-32" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-20" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-32" /></TableCell>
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
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Invitations</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Invite teachers, parents, and students to join your school.
            </p>
          </div>
          <Button
            onClick={() => setOpenInvite(true)}
            className="whitespace-nowrap"
          >
            <Plus className="size-4 mr-2" />
            Invite user
          </Button>
        </div>

        {error ? (
          <div className="mb-4 rounded-lg border border-destructive bg-danger-soft p-3 flex items-start gap-3">
            <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
            <div className="text-sm text-destructive">{error}</div>
          </div>
        ) : null}

        {lastSent ? (
          <div className="mb-4 rounded-lg border border-emerald bg-emerald-soft p-3 flex items-start gap-3">
            <CheckCircle2 className="size-5 text-[#047857]" aria-hidden="true" />
            <div className="text-sm text-[#047857]">
              Invitation sent to <span className="font-semibold">{lastSent}</span>.
              {lastInviteUrl ? (
                <div className="mt-1 break-all text-[12px]">
                  Invitation link:{" "}
                  <a
                    href={lastInviteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline underline-offset-2"
                  >
                    {lastInviteUrl}
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {invitations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted text-muted-foreground mb-4" aria-hidden="true">
              <Users className="size-6" />
            </div>
            <h2 className="text-lg font-semibold text-navy">No invitations yet</h2>
            <p className="mt-1 text-[13px] text-muted-foreground max-w-sm">
              Invite teachers, parents, and students to join your school.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>School</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableCell className="w-48">
                        <div className="flex items-center gap-2">
                          <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
                          <div>
                            <p className="text-sm font-medium text-foreground">{invitation.email}</p>
                            {invitation.acceptedByName ? (
                              <p className="text-[12px] text-muted-foreground">
                                Set up by {invitation.acceptedByName}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{invitation.role}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">{invitation.schoolId}</TableCell>
                      <TableCell className="text-center">
                        <StatusBadge status={invitation.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center gap-1">
                          {invitation.status === "pending" ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setRevokeId(invitation.id);
                                setOpenRevoke(true);
                              }}
                              className="text-destructive hover:bg-danger-soft"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
        )}
      </section>

      {/* Invite User Sheet */}
      <Sheet open={openInvite} onOpenChange={setOpenInvite}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Invite user</SheetTitle>
            <SheetDescription>
              Enter the user&apos;s email and select their role. They will receive an enrollment link.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit(onInviteSubmit)} noValidate className="space-y-4 p-4 sm:p-6">
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">Email address</Label>
              <Input
                id="invite-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="teacher@lighthouse.ng"
                {...register("email")}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "invite-email-error" : undefined}
              />
              {errors.email ? (
                <p id="invite-email-error" role="alert" className="text-[12px] font-medium text-destructive">
                  {errors.email.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Select onValueChange={(value) => setValue("role", value, { shouldValidate: true })}>
                <SelectTrigger id="invite-role">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {INVITE_ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-[12px] text-muted-foreground">
              School is set to your current school and cannot be changed here.
            </p>
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => setOpenInvite(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || formIsSubmitting}>
                {submitting || formIsSubmitting ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    <Mail className="size-4 mr-2" />
                    Send invitation
                  </>
                )}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Revoke Confirmation Dialog */}
      <Dialog open={openRevoke} onOpenChange={(open) => {
        if (!open) setOpenRevoke(false);
        if (!open) setRevokeId(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke invitation?</DialogTitle>
            <DialogDescription>
              This invitation link will no longer work. The invited user will need a new invitation to join.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpenRevoke(false)}>
              Keep invitation
            </Button>
            <Button
              onClick={() => handleRevoke(revokeId!)}
              disabled={revokingId === revokeId}
              className="text-destructive"
            >
              {revokingId === revokeId ? (
                <>
                  <Loader2 className="size-4 mr-2 animate-spin" />
                  Revoking…
                </>
              ) : (
                <>
                  <Trash2 className="size-4 mr-2" />
                  Revoke invitation
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

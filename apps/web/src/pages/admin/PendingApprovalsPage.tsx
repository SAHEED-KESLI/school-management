import { useState, useEffect } from "react";
import {
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  listApprovalRequestsRequest,
  approveRequestRequest,
  rejectRequestRequest,
  deleteApprovalRequestRequest,
} from "@/api/auth";
import type { ApprovalRequestItem, ApproveRequestPayload, RejectRequestPayload } from "@/api/auth";

const APPROVE_ROLE_OPTIONS: { value: "parent" | "student"; label: string }[] = [
  { value: "parent", label: "Parent" },
  { value: "student", label: "Student" },
];

export default function PendingApprovalsPage() {
  const [requests, setRequests] = useState<ApprovalRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openApprove, setOpenApprove] = useState(false);
  const [openReject, setOpenReject] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [approveId, setApproveId] = useState<string | null>(null);
  const [approveRole, setApproveRole] = useState<"parent" | "student">("parent");
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<{ type: "approve" | "reject" | "delete"; name: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    listApprovalRequestsRequest()
      .then((list) => {
        if (mounted) setRequests(list);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : "Failed to load approval requests.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleApprove = async (id: string, role: "parent" | "student") => {
    setApprovingId(id);
    try {
      const payload: ApproveRequestPayload = { role };
      await approveRequestRequest(id, payload);
      const item = requests.find((r) => r.id === id);
      setLastAction({ type: "approve", name: item?.fullName ?? "User" });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve request.");
    } finally {
      setApprovingId(null);
      setOpenApprove(false);
      setApproveId(null);
    }
  };

  const handleReject = async (id: string) => {
    setRejectingId(id);
    try {
      const payload: RejectRequestPayload = { reason: rejectReason || undefined };
      await rejectRequestRequest(id, payload);
      const item = requests.find((r) => r.id === id);
      setLastAction({ type: "reject", name: item?.fullName ?? "User" });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject request.");
    } finally {
      setRejectingId(null);
      setOpenReject(false);
      setRejectId(null);
      setRejectReason("");
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteApprovalRequestRequest(id);
      const item = requests.find((r) => r.id === id);
      setLastAction({ type: "delete", name: item?.fullName ?? "User" });
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete request.");
    } finally {
      setDeletingId(null);
      setOpenDelete(false);
      setDeleteId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <section className="rounded-2xl border border-border bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Approval Requests</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber/30 bg-amber-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning-foreground">
              <Clock className="size-3.5" /> 3 pending
            </span>
          </div>
          <div className="space-y-2">
            <TableBody>
              {[1, 2, 3].map((i) => (
                <TableRow key={i}>
                  <TableCell className="h-20"><Skeleton className="h-10 w-32" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-16" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-32" /></TableCell>
                  <TableCell className="h-20"><Skeleton className="h-8 w-20" /></TableCell>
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
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-navy">Approval Requests</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber/30 bg-amber-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning-foreground">
              <Clock className="size-3.5" /> {requests.filter((r) => r.status === "pending").length} pending
            </span>
          </div>
        </div>

        {error ? (
          <div className="mb-4 rounded-lg border border-destructive bg-danger-soft p-3 flex items-start gap-3">
            <AlertCircle className="size-5 text-destructive" aria-hidden="true" />
            <div className="text-sm text-destructive">{error}</div>
          </div>
        ) : null}

        {lastAction ? (
          <div className="mb-4 rounded-lg border border-emerald bg-emerald-soft p-3 flex items-start gap-3">
            <CheckCircle2 className="size-5 text-[#047857]" aria-hidden="true" />
            <div className="text-sm text-[#047857]">
              {lastAction.type === "approve"
                ? `${lastAction.name} approved. They can now set their password and sign in.`
                : lastAction.type === "reject"
                  ? `${lastAction.name} request rejected.`
                  : `${lastAction.name} and all associated records were permanently deleted.`}
            </div>
          </div>
        ) : null}

        {requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-emerald-soft text-[#047857] mb-4" aria-hidden="true">
              <CheckCircle2 className="size-6" />
            </div>
            <h2 className="text-lg font-semibold text-navy">No pending requests</h2>
            <p className="mt-1 text-[13px] text-muted-foreground max-w-sm">
              All enrollment requests are up to date.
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
                  <TableHead className="text-center">Requested at</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="w-48">
                      <div className="flex items-center gap-2">
                        <User className="size-4 text-muted-foreground" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-foreground">{request.fullName}</p>
                          <p className="text-[12px] text-muted-foreground">{request.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{request.role}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-foreground">{request.schoolName}</TableCell>
                    <TableCell className="text-center text-sm text-foreground">
                      {new Date(request.requestedAt).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => {
                            setApproveId(request.id);
                            setApproveRole(request.role === "student" ? "student" : "parent");
                            setOpenApprove(true);
                          }}
                          disabled={approvingId === request.id}
                        >
                          {approvingId === request.id ? (
                            <Loader2 className="size-4" />
                          ) : (
                            <Clock className="size-4" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setRejectId(request.id);
                            setOpenReject(true);
                          }}
                          className="text-destructive hover:bg-danger-soft"
                          disabled={rejectingId === request.id}
                        >
                          {rejectingId === request.id ? (
                            <Loader2 className="size-4" />
                          ) : (
                            <Trash2 className="size-4" />
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeleteId(request.id);
                            setOpenDelete(true);
                          }}
                          className="text-destructive"
                          disabled={deletingId === request.id}
                        >
                          {deletingId === request.id ? <Loader2 className="size-4" /> : "Delete"}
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

      {/* Approve Dialog */}
      <Dialog open={openApprove} onOpenChange={(open) => {
        if (!open) setOpenApprove(false);
        if (!open) setApproveId(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve enrollment request?</DialogTitle>
            <DialogDescription>
              Approve <span className="font-medium">{requests.find((r) => r.id === approveId)?.fullName ?? "this user"}</span> as a <span className="font-medium">{requests.find((r) => r.id === approveId)?.role ?? ""}</span> at{" "}
              <span className="font-medium">{requests.find((r) => r.id === approveId)?.schoolName ?? ""}</span>. They will be able to set their password and sign in.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (approveId) {
              handleApprove(approveId, approveRole);
            }
          }} noValidate className="p-4 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="approve-role">Confirm role</Label>
              <Select value={approveRole} onValueChange={(value) => setApproveRole(value as "parent" | "student")}>
                <SelectTrigger id="approve-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {APPROVE_ROLE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => setOpenApprove(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={approvingId === approveId}>
                {approvingId === approveId ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Approving…
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-4 mr-2" />
                    Approve user
                  </>
                )}
              </Button>
            </SheetFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={openDelete} onOpenChange={(open) => {
        if (!open) setOpenDelete(false);
        if (!open) setDeleteId(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete account permanently?</DialogTitle>
            <DialogDescription>
              This permanently deletes <span className="font-medium">{requests.find((r) => r.id === deleteId)?.fullName ?? "this user"}</span> (
              <span className="font-medium">{requests.find((r) => r.id === deleteId)?.email ?? ""}</span>) and all records
              associated with their account. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (deleteId) handleDelete(deleteId);
          }} noValidate className="p-4 sm:p-6 space-y-4">
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => setOpenDelete(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={deletingId === deleteId}>
                {deletingId === deleteId ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Deleting…
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4 mr-2" />
                    Delete permanently
                  </>
                )}
              </Button>
            </SheetFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={openReject} onOpenChange={(open) => {
        if (!open) setOpenReject(false);
        if (!open) setRejectId(null);
        if (!open) setRejectReason("");
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject enrollment request?</DialogTitle>
            <DialogDescription>
              Reject <span className="font-medium">{requests.find((r) => r.id === rejectId)?.fullName ?? "this user"}</span>'s request to join{" "}
              <span className="font-medium">{requests.find((r) => r.id === rejectId)?.schoolName ?? ""}</span> as a{" "}
              <span className="font-medium">{requests.find((r) => r.id === rejectId)?.role ?? ""}</span>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => {
            e.preventDefault();
            if (rejectId) handleReject(rejectId);
          }} noValidate className="p-4 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">Reason (optional)</Label>
              <Textarea
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Why is this request being rejected?"
              />
            </div>
            <SheetFooter>
              <Button type="button" variant="outline" onClick={() => setOpenReject(false)}>
                Keep request
              </Button>
              <Button type="submit" disabled={rejectingId === rejectId} className="text-destructive">
                {rejectingId === rejectId ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Rejecting…
                  </>
                ) : (
                  <>
                    <Trash2 className="size-4 mr-2" />
                    Reject request
                  </>
                )}
              </Button>
            </SheetFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  History,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { PageSkeleton, ListSkeleton } from "@/components/features/PageSkeleton";
import { EmptyState } from "@/components/features/EmptyState";
import { ChildSwitcher } from "@/components/features/ChildSwitcher";
import { FeeStatusBadge } from "@/components/features/StatusBadge";
import { ReceiptSheet, type ReceiptData } from "@/components/features/ReceiptSheet";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/app/auth-context";
import { useParentChild } from "@/app/parent-child-context";
import { mockApi } from "@/lib/mock";
import { downloadPdf } from "@/lib/pdf";
import { formatDate, formatNaira, formatTime, initialsOf } from "@/lib/utils";
import type { Payment, ParentPaymentHistoryItem } from "@/types";

export default function ParentFeesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { selectedChild, selectedChildId } = useParentChild();

  const childQuery = useQuery({
    queryKey: ["parent-child", selectedChildId],
    queryFn: () => mockApi.getParentChild(selectedChildId),
    enabled: Boolean(selectedChildId),
  });

  const historyQuery = useQuery({
    queryKey: ["parent-payments", selectedChildId],
    queryFn: () => mockApi.getParentPaymentHistory(selectedChildId),
    enabled: Boolean(selectedChildId),
  });

  const [payOpen, setPayOpen] = useState(false);
  const [paymentResult, setPaymentResult] = useState<Payment | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const freshChild = childQuery.data?.studentId === selectedChildId ? childQuery.data : null;
  const child = freshChild ?? selectedChild;

  const payMutation = useMutation({
    mutationFn: (variables: { childId: string; invoiceId: string; amount: number }) =>
      mockApi.recordPaystackPayment(variables),
    onSuccess: (payment, variables) => {
      setPaymentResult(payment);
      queryClient.invalidateQueries({ queryKey: ["parent-children"] });
      queryClient.invalidateQueries({ queryKey: ["parent-child", variables.childId] });
      queryClient.invalidateQueries({ queryKey: ["parent-child"] });
      queryClient.invalidateQueries({ queryKey: ["parent-payments", variables.childId] });
      queryClient.invalidateQueries({ queryKey: ["fees"] });
      toast({
        title: "Payment successful",
        description: `Your payment for ${child?.label ?? "your child"} has been confirmed by Paystack.`,
      });
    },
  });

  const history = useMemo(() => historyQuery.data ?? [], [historyQuery.data]);

  const breakdownTotal = useMemo(
    () => (child?.feeBreakdown ?? []).reduce((sum, item) => sum + item.amount, 0),
    [child],
  );

  if (!child) {
    return <PageSkeleton cards={2} />;
  }

  const isPaid = child.feeStatus === "Paid" || child.amountDue <= 0;
  const invoiceTotal = isPaid ? breakdownTotal : child.amountDue || breakdownTotal;
  const totalDue = isPaid ? breakdownTotal : child.amountDue;

  const openPayDialog = () => {
    setPaymentResult(null);
    payMutation.reset();
    setPayOpen(true);
  };

  const handlePayDialogChange = (open: boolean) => {
    if (!open && payMutation.isPending) return;
    setPayOpen(open);
    if (!open) {
      setPaymentResult(null);
      payMutation.reset();
    }
  };

  const handleConfirmPayment = () => {
    payMutation.mutate({
      childId: child.studentId,
      invoiceId: child.invoiceId,
      amount: totalDue,
    });
  };

  const handleDownloadReceipt = (payment: Payment) => {
    const fileName = `Receipt_${payment.reference}.pdf`;
    downloadPdf({
      fileName,
      title: "Payment Receipt",
      subtitle: `${child.label} • ${child.className}`,
      badge: "Payment Successful • Verified by Paystack",
      meta: [
        `Invoice: ${payment.invoiceId}`,
        `Date: ${formatDate(payment.date)}, ${formatTime(payment.date)}`,
      ],
      rows: [
        { label: "Student", value: child.label },
        { label: "Class", value: child.className },
        { label: "Amount Paid", value: formatNaira(payment.amount), bold: true },
        { label: "Paystack Reference", value: payment.reference },
        { label: "Channel", value: payment.channel },
        { label: "Status", value: "Paid" },
      ],
      footer: [
        "Verified by Paystack webhook. Payments are only marked paid after verification.",
        "Lighthouse Schools • Victoria Island, Lagos",
      ],
    });
    toast({ title: "Receipt downloaded.", description: `${fileName} saved to your device.` });
  };

  const openHistoryReceipt = (item: ParentPaymentHistoryItem) => {
    setReceipt({
      studentName: child.label,
      className: child.className,
      amount: item.amount,
      channel: item.channel,
      reference: item.reference,
      date: item.date,
      status: item.status,
      verified: item.status === "Paid",
    });
    setReceiptOpen(true);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="School Fees"
        description={`${user?.name ?? "Mr. Tunde Balogun"} • Parent`}
        backTo="/parent/dashboard"
        backLabel="Parent Dashboard"
      />

      {/* Child card + switch */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar className="size-12 shrink-0">
              <AvatarFallback className="bg-navy text-[15px] font-bold text-white">
                {initialsOf(child.label)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold leading-tight text-navy">{child.label}</h2>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {child.className} • Term 1 (2026/2027)
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-1.5 sm:items-end">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Switch child
            </span>
            <ChildSwitcher compact className="w-full border-0 bg-muted/40 p-2 shadow-none sm:w-60" />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Invoice */}
        <Card className="flex flex-col gap-4 p-4 sm:p-5 lg:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Invoice #{child.invoiceId}
              </p>
              <h2 className="mt-1 text-[18px] font-bold leading-snug tracking-[-0.01em] text-navy">
                First Term Tuition &amp; Levies
              </h2>
            </div>
            <FeeStatusBadge status={child.feeStatus} className="min-h-7 px-3 text-[12px]" />
          </div>

          <ul className="divide-y divide-border/70 rounded-xl border border-border bg-background/40">
            {child.feeBreakdown.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <span className="text-[13px] text-muted-foreground">{item.label}</span>
                <span className="shrink-0 text-sm font-semibold text-navy tabular-nums">
                  {formatNaira(item.amount)}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
            <span className="text-sm font-semibold text-navy">{isPaid ? "Total Paid" : "Total Due"}</span>
            <span className="text-[24px] font-bold leading-none tracking-[-0.02em] text-navy tabular-nums">
              {formatNaira(invoiceTotal)}
            </span>
          </div>

          <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
            {isPaid
              ? "Settled in full • Secured by Paystack (Card, Bank Transfer, USSD). Your receipt is in Payment History."
              : `Due by ${formatDate(child.dueDate)} • Secured by Paystack (Card, Bank Transfer, USSD)`}
          </p>

          {isPaid ? (
            <Button type="button" variant="outline" disabled className="min-h-12 w-full">
              <CheckCircle2 className="size-4 text-[#047857]" aria-hidden="true" />
              Paid in Full
            </Button>
          ) : (
            <Button type="button" onClick={openPayDialog} className="min-h-12 w-full">
              <CreditCard className="size-4" aria-hidden="true" />
              Pay {formatNaira(totalDue)} via Paystack
            </Button>
          )}
        </Card>

        {/* Payment history */}
        <Card className="p-4 sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
              <History className="size-[18px] text-[#047857]" aria-hidden="true" />
              Payment History
            </h2>
            <Badge variant="muted">{history.length} records</Badge>
          </div>

          {historyQuery.isLoading ? (
            <ListSkeleton rows={3} />
          ) : historyQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-2">
                <div>
                  <AlertTitle>Could not load payment history</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" size="sm" className="w-fit" onClick={() => historyQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : history.length === 0 ? (
            <EmptyState
              icon={History}
              title="No payments yet"
              description="Receipts for settled invoices will appear here once Paystack confirms payment."
              className="py-7"
            />
          ) : (
            <ul className="space-y-2.5">
              {history.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openHistoryReceipt(item)}
                    aria-label={`Open receipt for ${item.label}, ${formatNaira(item.amount)}`}
                    className="transition-state flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-white p-3.5 text-left outline-none hover:border-emerald/45 hover:bg-emerald-soft/20 focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-navy">{item.label}</p>
                      <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                        {formatDate(item.date)} • {item.channel}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-navy tabular-nums">
                          {formatNaira(item.amount)}
                        </span>
                        <FeeStatusBadge status={item.status} />
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Paystack checkout simulation */}
      <Dialog open={payOpen} onOpenChange={handlePayDialogChange}>
        <DialogContent
          className="sm:max-w-md"
          onPointerDownOutside={(event) => {
            if (payMutation.isPending) event.preventDefault();
          }}
          onEscapeKeyDown={(event) => {
            if (payMutation.isPending) event.preventDefault();
          }}
        >
          {paymentResult ? (
            <>
              <div className="flex flex-col items-center text-center">
                <span
                  className="animate-pop-in flex size-16 items-center justify-center rounded-full bg-emerald-soft text-[#047857]"
                  aria-hidden="true"
                >
                  <CheckCircle2 className="size-9" />
                </span>
                <DialogTitle className="mt-3 text-[20px]">Payment Successful</DialogTitle>
                <DialogDescription className="mt-1 max-w-xs">
                  Your payment for {child.label} ({child.className}) has been confirmed by Paystack.
                </DialogDescription>
              </div>

              <div className="rounded-xl border border-border bg-background/60 p-4">
                <dl className="space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Amount Paid</dt>
                    <dd className="font-bold text-navy tabular-nums">{formatNaira(paymentResult.amount)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Paystack Ref</dt>
                    <dd className="min-w-0 break-all text-right font-semibold text-navy">
                      {paymentResult.reference}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Date</dt>
                    <dd className="text-right font-medium text-navy">
                      {formatDate(paymentResult.date)}, {formatTime(paymentResult.date)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Invoice</dt>
                    <dd className="font-medium text-navy">#{paymentResult.invoiceId}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  onClick={() => handleDownloadReceipt(paymentResult)}
                  className="min-h-11 w-full"
                >
                  <Download className="size-4" aria-hidden="true" />
                  Download PDF Receipt
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handlePayDialogChange(false)}
                  className="min-h-11 w-full"
                >
                  Back to Invoices
                </Button>
              </div>
            </>
          ) : (
            <>
              <DialogHeader>
                <div className="mb-2 flex items-center gap-2.5">
                  <span
                    className="flex size-10 items-center justify-center rounded-xl bg-[#0F2A4A] text-white"
                    aria-hidden="true"
                  >
                    <Wallet className="size-5" />
                  </span>
                  <div>
                    <p className="text-[15px] font-bold leading-none tracking-[-0.01em] text-[#0F2A4A]">
                      Paystack
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                      Secure Checkout • Simulated for prototype
                    </p>
                  </div>
                </div>
                <DialogTitle>Pay School Fees</DialogTitle>
                <DialogDescription>
                  Review the invoice details below and confirm to complete payment via Paystack.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
                <div className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-muted-foreground">Student</span>
                  <span className="text-right font-semibold text-navy">
                    {child.label} ({child.className})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-muted-foreground">Invoice</span>
                  <span className="font-medium text-navy">#{child.invoiceId}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-muted-foreground">Parent email</span>
                  <span className="min-w-0 break-all text-right font-medium text-navy">
                    {user?.email ?? "parent@lighthouse.ng"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="text-sm font-semibold text-navy">Amount Due</span>
                  <span className="text-[22px] font-bold text-navy tabular-nums">{formatNaira(totalDue)}</span>
                </div>
              </div>

              {payMutation.isError ? (
                <Alert variant="destructive">
                  <AlertCircle aria-hidden="true" />
                  <div>
                    <AlertTitle>Payment could not be completed</AlertTitle>
                    <AlertDescription>
                      {payMutation.error instanceof Error
                        ? payMutation.error.message
                        : "Please try again."}
                    </AlertDescription>
                  </div>
                </Alert>
              ) : null}

              <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                Payments are only marked paid after Paystack verification. A unique reference will be issued for
                this transaction.
              </p>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handlePayDialogChange(false)}
                  disabled={payMutation.isPending}
                  className="min-h-11 w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={payMutation.isPending}
                  className="min-h-11 w-full sm:w-auto"
                >
                  {payMutation.isPending ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      Processing with Paystack...
                    </>
                  ) : (
                    <>
                      <CreditCard className="size-4" aria-hidden="true" />
                      Pay {formatNaira(totalDue)}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Historical receipt preview */}
      <ReceiptSheet open={receiptOpen} onOpenChange={setReceiptOpen} receipt={receipt} />
    </div>
  );
}

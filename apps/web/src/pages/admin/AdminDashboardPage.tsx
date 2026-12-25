import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  Megaphone,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { StatCard } from "@/components/features/StatCard";
import { FeeStatusBadge } from "@/components/features/StatusBadge";
import { ReceiptSheet, type ReceiptData } from "@/components/features/ReceiptSheet";
import { PageSkeleton } from "@/components/features/PageSkeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { mockApi } from "@/lib/mock";
import { cn, formatNaira, formatNairaMillions, initialsOf } from "@/lib/utils";
import type { FeeStatus, Payment } from "@/types";

type RecentRow =
  | {
      kind: "payment";
      id: string;
      studentName: string;
      className: string;
      amount: number;
      channel: string;
      status: FeeStatus;
      payment: Payment;
    }
  | {
      kind: "invoice";
      id: string;
      studentName: string;
      className: string;
      amount: number;
      channel: string;
      status: FeeStatus;
      invoiceId: string;
    };

const activityIcon = {
  attendance: { icon: ClipboardCheck, tile: "bg-emerald-soft text-[#047857]" },
  payment: { icon: CreditCard, tile: "bg-navy-soft text-navy" },
  grading: { icon: GraduationCap, tile: "bg-amber-soft text-[#92400e]" },
} as const;

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const overviewQuery = useQuery({ queryKey: ["school-overview"], queryFn: () => mockApi.getSchoolOverview() });
  const feesQuery = useQuery({ queryKey: ["fees"], queryFn: () => mockApi.getFees() });
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const chartRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const bars = chartRef.current?.querySelectorAll<HTMLElement>("[data-bar]");
      if (!bars || bars.length === 0) return;
      gsap.fromTo(
        bars,
        { height: "0%" },
        {
          height: (_index, el) => (el as HTMLElement).style.height || "0%",
          duration: 0.8,
          ease: EASE_ENTER,
          stagger: 0.06,
          delay: 0.15,
        },
      );
    },
    { scope: chartRef, dependencies: [overviewQuery.data] },
  );

  const reminderMutation = useMutation({
    mutationFn: (variables: { invoiceId: string; studentName: string }) => mockApi.sendPaymentReminder(variables.invoiceId),
    onSuccess: (_result, variables) => {
      toast({
        title: "Payment reminder sent",
        description: `An SMS and email reminder was queued for ${variables.studentName}'s parent.`,
      });
    },
  });

  const recentRows = useMemo<RecentRow[]>(() => {
    const fees = feesQuery.data;
    if (!fees) return [];
    const rows: RecentRow[] = fees.payments.slice(0, 2).map((payment) => ({
      kind: "payment",
      id: payment.id,
      studentName: payment.studentName,
      className: payment.className,
      amount: payment.amount,
      channel: payment.channel,
      status: payment.status,
      payment,
    }));
    const overdue = fees.invoices.find((invoice) => invoice.status === "Overdue");
    if (overdue) {
      rows.push({
        kind: "invoice",
        id: overdue.id,
        studentName: overdue.studentName,
        className: overdue.className,
        amount: overdue.amount,
        channel: `Invoice #${overdue.id}`,
        status: overdue.status,
        invoiceId: overdue.id,
      });
    }
    return rows;
  }, [feesQuery.data]);

  const openReceipt = (payment: Payment) => {
    setReceipt({
      studentName: payment.studentName,
      className: payment.className,
      amount: payment.amount,
      channel: payment.channel,
      reference: payment.reference,
      date: payment.date,
      status: payment.status,
      invoiceId: payment.invoiceId,
      verified: payment.verified,
    });
    setReceiptOpen(true);
  };

  if (overviewQuery.isLoading || feesQuery.isLoading) {
    return <PageSkeleton cards={4} />;
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <div className="space-y-5">
        <PageHeader title="School Overview" description="2026/2027 Academic Session · First Term" />
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load the school overview</AlertTitle>
              <AlertDescription>Your connection timed out. Please try again.</AlertDescription>
            </div>
            <Button variant="outline" onClick={() => overviewQuery.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const overview = overviewQuery.data;
  const collectionPercent = Math.round((overview.feesCollected / overview.feesBilled) * 1000) / 10;
  const maxWeekly = Math.max(...overview.weeklyCollections.map((item) => item.amountMillions));

  return (
    <div className="space-y-5">
      <PageHeader
        title="School Overview"
        description={`${overview.session} Academic Session · ${overview.term} (${overview.week})`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/admin/announcements">
                <Megaphone className="size-4" aria-hidden="true" />
                Send Announcement
              </Link>
            </Button>
            <Button asChild>
              <Link to="/admin/students?enroll=1">
                <UserPlus className="size-4" aria-hidden="true" />
                Enroll Student
              </Link>
            </Button>
          </>
        }
      />

      <section aria-label="Key school metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active Students"
          value={overview.activeStudents.toLocaleString("en-NG")}
          hint={`${overview.teachers} Teachers · ${overview.classes} Classes`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Today's Attendance"
          value={`${overview.attendanceRate}%`}
          hint={`${overview.presentToday} Present · ${overview.absentToday} Absent · ${overview.lateToday} Late`}
          icon={ClipboardCheck}
          tone="emerald"
        />
        <StatCard
          label="Fees Collected"
          value={formatNaira(overview.feesCollected)}
          hint={`${collectionPercent}% of ${formatNaira(overview.feesBilled)} billed`}
          icon={Wallet}
          tone="emerald"
          progress={collectionPercent}
        />
        <StatCard
          label="Outstanding Fees"
          value={formatNaira(overview.feesOutstanding)}
          hint={`${overview.overdueInvoices} Overdue invoices`}
          icon={AlertTriangle}
          tone="amber"
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Term 1 Fee Collection (Paystack + Bank)</CardTitle>
              <CardDescription>Weekly inflow in millions (₦M)</CardDescription>
            </div>
            <Badge variant="success">
              <TrendingUp aria-hidden="true" />
              +12% vs last term
            </Badge>
          </CardHeader>
          <CardContent>
            <div ref={chartRef} className="grid grid-cols-6 items-end gap-2 sm:gap-4" role="img" aria-label="Weekly fee collection: Week 1 18.2 million, Week 2 14.5 million, Week 3 8.4 million, Week 4 5.1 million, Week 5 3.8 million, Week 6 2.4 million naira.">
              {overview.weeklyCollections.map((item, index) => {
                const heightPct = Math.max(8, Math.round((item.amountMillions / maxWeekly) * 100));
                return (
                  <div key={item.week} className="flex min-w-0 flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold text-navy tabular-nums sm:text-[12px]">
                      {formatNairaMillions(item.amountMillions)}
                    </span>
                    <div className="flex h-40 w-full items-end justify-center sm:h-48">
                      <div
                        className={cn(
                          "w-full max-w-11 rounded-t-md",
                          index === 0 ? "bg-emerald" : "bg-emerald/75",
                        )}
                        data-bar
                          style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">{item.week}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>What happened across the school today</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border/80">
              {overview.recentActivity.map((item) => {
                const meta = activityIcon[item.icon];
                const Icon = meta.icon;
                return (
                  <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", meta.tile)} aria-hidden="true">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium leading-snug text-navy">{item.text}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">{item.time}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Recent Fee Payments</CardTitle>
            <CardDescription>Live Paystack & bank transfer settlements</CardDescription>
          </div>
          <Link
            to="/admin/fees"
            className="transition-state inline-flex min-h-11 items-center gap-1 rounded-md text-[13px] font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all payments
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent>
          {/* Desktop table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[11px] font-semibold text-navy" aria-hidden="true">
                          {initialsOf(row.studentName)}
                        </span>
                        <span className="font-medium text-navy">{row.studentName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{row.className}</TableCell>
                    <TableCell className="text-right font-semibold text-navy tabular-nums">{formatNaira(row.amount)}</TableCell>
                    <TableCell className="text-muted-foreground">{row.channel}</TableCell>
                    <TableCell>
                      <FeeStatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {row.kind === "payment" ? (
                        <Button variant="outline" className="px-3" onClick={() => openReceipt(row.payment)}>
                          {row.status === "Paid" ? "Receipt" : "View"}
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          className="px-3"
                          disabled={reminderMutation.isPending}
                          onClick={() => reminderMutation.mutate({ invoiceId: row.invoiceId, studentName: row.studentName })}
                        >
                          Remind
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile stacked cards */}
          <ul className="space-y-3 md:hidden">
            {recentRows.map((row) => (
              <li key={row.id} className="rounded-xl border border-border p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[11px] font-semibold text-navy" aria-hidden="true">
                      {initialsOf(row.studentName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy">{row.studentName}</p>
                      <p className="text-[12px] text-muted-foreground">
                        {row.className} · {row.channel}
                      </p>
                    </div>
                  </div>
                  <FeeStatusBadge status={row.status} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-[15px] font-bold text-navy tabular-nums">{formatNaira(row.amount)}</span>
                  {row.kind === "payment" ? (
                    <Button variant="outline" className="px-3" onClick={() => openReceipt(row.payment)}>
                      {row.status === "Paid" ? "Receipt" : "View receipt"}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      className="px-3"
                      disabled={reminderMutation.isPending}
                      onClick={() => reminderMutation.mutate({ invoiceId: row.invoiceId, studentName: row.studentName })}
                    >
                      Remind
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <ReceiptSheet open={receiptOpen} onOpenChange={setReceiptOpen} receipt={receipt} />
    </div>
  );
}

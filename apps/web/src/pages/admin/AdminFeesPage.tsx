import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileText,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { PageSkeleton } from "@/components/features/PageSkeleton";
import { FeeStatusBadge } from "@/components/features/StatusBadge";
import { ReceiptSheet, type ReceiptData } from "@/components/features/ReceiptSheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { mockApi, STUDENT_CLASSES, TERMS } from "@/lib/mock";
import { formatDate, formatNaira, formatTime, initialsOf } from "@/lib/utils";
import type { FeeItem, FeeStatus, Invoice, Payment } from "@/types";

interface FeesData {
  feeItems: FeeItem[];
  invoices: Invoice[];
  payments: Payment[];
}

type FeesTab = "payments" | "invoices" | "fee-items";

const CLASS_FEE_ITEM: Record<string, string> = {
  "Primary 5A": "fee-pry",
  "JSS 2A": "fee-jss",
  "SS 1B": "fee-sss",
};

const generateSchema = z.object({
  className: z.enum(["JSS 2A", "SS 1B", "Primary 5A"]),
  term: z.enum(["Term 2", "Term 3"]),
  feeItemId: z.string().min(1, "Choose a fee item to bill."),
  dueDate: z.string().min(1, "Choose a due date for the invoices."),
});

type GenerateValues = z.infer<typeof generateSchema>;

const GENERATE_DEFAULTS: GenerateValues = {
  className: "JSS 2A",
  term: "Term 2",
  feeItemId: "fee-jss",
  dueDate: "2027-04-15",
};

export default function AdminFeesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const feesQuery = useQuery({ queryKey: ["fees"], queryFn: () => mockApi.getFees() });

  const [tab, setTab] = useState<FeesTab>("payments");
  const [invoiceTerm, setInvoiceTerm] = useState<string>("all");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const feeItems = useMemo(() => feesQuery.data?.feeItems ?? [], [feesQuery.data]);
  const invoices = useMemo(() => feesQuery.data?.invoices ?? [], [feesQuery.data]);
  const payments = useMemo(() => feesQuery.data?.payments ?? [], [feesQuery.data]);

  const generateForm = useForm<GenerateValues>({
    resolver: zodResolver(generateSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: GENERATE_DEFAULTS,
  });

  const generateTerm = generateForm.watch("term");
  const generateClass = generateForm.watch("className");
  const generateFeeItemId = generateForm.watch("feeItemId");

  // Keep the fee item aligned with the chosen class when the dialog opens.
  useEffect(() => {
    if (!generateOpen) return;
    if (generateClass && CLASS_FEE_ITEM[generateClass] && !generateForm.formState.dirtyFields.feeItemId) {
      generateForm.setValue("feeItemId", CLASS_FEE_ITEM[generateClass]!);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generateOpen, generateClass]);

  const generateMutation = useMutation({
    mutationFn: (values: GenerateValues) => mockApi.generateInvoices(values),
    onSuccess: (created, variables) => {
      queryClient.setQueryData<FeesData>(["fees"], (previous) => {
        if (!previous) return previous;
        return { ...previous, invoices: [...created, ...previous.invoices] };
      });
      queryClient.invalidateQueries({ queryKey: ["fees"] });
      setGenerateOpen(false);
      setTab("invoices");
      setInvoiceTerm(variables.term);
      toast({
        title: "Term invoices generated",
        description: `${created.length} ${variables.term} invoices created for ${variables.className} at ${formatNaira(created[0]?.amount ?? 0)} each.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not generate invoices",
        description: error instanceof Error ? error.message : "Please check the details and try again.",
        variant: "error",
      });
    },
  });

  const reminderMutation = useMutation({
    mutationFn: (variables: { invoiceId: string; studentName: string }) =>
      mockApi.sendPaymentReminder(variables.invoiceId),
    onSuccess: (_result, variables) => {
      toast({
        title: "Payment reminder sent",
        description: `An SMS and email reminder was queued for ${variables.studentName}'s parent.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not send reminder",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const openGenerate = (preferredTerm?: string) => {
    const term: GenerateValues["term"] =
      preferredTerm === "Term 3" ? "Term 3" : preferredTerm === "Term 2" ? "Term 2" : "Term 2";
    const className: GenerateValues["className"] = "JSS 2A";
    const feeItemId =
      feeItems.find((item) => item.id === CLASS_FEE_ITEM[className])?.id ?? feeItems[0]?.id ?? "fee-jss";
    generateForm.reset({
      className,
      term,
      feeItemId,
      dueDate: term === "Term 2" ? "2027-04-15" : "2027-08-15",
    });
    setGenerateOpen(true);
  };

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

  const filteredInvoices = useMemo(
    () => invoices.filter((invoice) => invoiceTerm === "all" || invoice.term === invoiceTerm),
    [invoices, invoiceTerm],
  );

  const paidTotal = payments.reduce((sum, payment) => sum + (payment.status === "Paid" ? payment.amount : 0), 0);
  const outstandingTotal = invoices
    .filter((invoice) => invoice.status !== "Paid")
    .reduce((sum, invoice) => sum + invoice.amount, 0);

  const generateErrors = generateForm.formState.errors;

  if (feesQuery.isLoading) {
    return <PageSkeleton cards={4} />;
  }

  if (feesQuery.isError || !feesQuery.data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Fees & Paystack" description="Track fee items, term invoices and verified payments." />
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <AlertTitle>Could not load fees & payments</AlertTitle>
              <AlertDescription>Check your connection and try again.</AlertDescription>
            </div>
            <Button variant="outline" onClick={() => feesQuery.refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fees & Paystack"
        description="Fee schedule, term invoices and verified Paystack + bank payments in one ledger."
        actions={
          <Button type="button" onClick={() => openGenerate()}>
            <ReceiptText className="size-4" aria-hidden="true" />
            Generate Term Invoices
          </Button>
        }
      />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Fee ledger summary">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-[#047857]" aria-hidden="true">
            <CheckCircle2 className="size-5" />
          </span>
          <div>
            <p className="text-[12px] font-medium text-muted-foreground">Verified Payments (loaded)</p>
            <p className="text-lg font-bold text-navy tabular-nums">{formatNaira(paidTotal)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-soft text-[#92400e]" aria-hidden="true">
            <CalendarClock className="size-5" />
          </span>
          <div>
            <p className="text-[12px] font-medium text-muted-foreground">Outstanding Invoices</p>
            <p className="text-lg font-bold text-navy tabular-nums">{formatNaira(outstandingTotal)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-navy-soft text-navy" aria-hidden="true">
            <FileText className="size-5" />
          </span>
          <div>
            <p className="text-[12px] font-medium text-muted-foreground">Invoices on File</p>
            <p className="text-lg font-bold text-navy tabular-nums">
              {invoices.length} <span className="text-[12px] font-medium text-muted-foreground">({invoices.filter((item) => item.status !== "Paid").length} open)</span>
            </p>
          </div>
        </Card>
      </section>

      <Tabs value={tab} onValueChange={(value) => setTab(value as FeesTab)}>
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
          <TabsTrigger value="payments">Payments &amp; Receipts</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="fee-items">Fee Items</TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* Payments & Receipts                                               */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="payments">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy">All Paystack &amp; Bank Payments</h2>
                <p className="text-[13px] text-muted-foreground">Tap a row to preview its verified receipt.</p>
              </div>
              <Badge variant="success">{payments.length} settlements loaded</Badge>
            </div>

            {payments.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="No payments recorded"
                description="Paystack and bank settlements will appear here as soon as they are verified."
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Student</TableHead>
                        <TableHead>Reference &amp; Date</TableHead>
                        <TableHead>Channel</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Receipt</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((payment) => (
                        <TableRow
                          key={payment.id}
                          onClick={() => openReceipt(payment)}
                          className="cursor-pointer"
                        >
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <span
                                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-soft text-[11px] font-semibold text-navy"
                                aria-hidden="true"
                              >
                                {initialsOf(payment.studentName)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-navy">{payment.studentName}</p>
                                <p className="truncate text-[12px] text-muted-foreground">
                                  {payment.className} • {payment.invoiceId}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-navy tabular-nums">{payment.reference}</p>
                            <p className="text-[12px] text-muted-foreground">
                              {formatDate(payment.date)} • {formatTime(payment.date)}
                            </p>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{payment.channel}</TableCell>
                          <TableCell className="text-right font-semibold text-navy tabular-nums">
                            {formatNaira(payment.amount)}
                          </TableCell>
                          <TableCell>
                            <FeeStatusBadge status={payment.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={(event) => {
                                event.stopPropagation();
                                openReceipt(payment);
                              }}
                            >
                              View receipt
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <ul className="space-y-2.5 md:hidden">
                  {payments.map((payment) => (
                    <li key={payment.id}>
                      <button
                        type="button"
                        onClick={() => openReceipt(payment)}
                        className="transition-state flex w-full flex-col gap-2.5 rounded-xl border border-border bg-white p-4 text-left outline-none hover:border-navy/25 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-navy">
                              {payment.studentName} ({payment.className})
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                              Ref: {payment.reference} • {formatDate(payment.date)}
                            </span>
                          </span>
                          <FeeStatusBadge status={payment.status} />
                        </span>
                        <span className="flex items-center justify-between gap-3">
                          <span className="text-lg font-bold text-navy tabular-nums">{formatNaira(payment.amount)}</span>
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
                            {payment.channel}
                            <ChevronRight className="size-4" aria-hidden="true" />
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* Invoices                                                          */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="invoices">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-navy">Term Invoices</h2>
                <p className="text-[13px] text-muted-foreground">
                  Filter by term, send reminders, or generate a new term&apos;s invoices.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="w-full sm:w-44">
                  <Select value={invoiceTerm} onValueChange={setInvoiceTerm}>
                    <SelectTrigger aria-label="Filter invoices by term">
                      <SelectValue placeholder="All Terms" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Terms</SelectItem>
                      {TERMS.map((term) => (
                        <SelectItem key={term} value={term}>
                          {term}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openGenerate(invoiceTerm)}
                  className="w-full sm:w-auto"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Generate Term Invoices
                </Button>
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={invoiceTerm === "all" ? "No invoices on file" : `No invoices for ${invoiceTerm}`}
                description={
                  invoiceTerm === "all"
                    ? "Generate term invoices to bill every student in a class."
                    : `No ${invoiceTerm} invoices exist yet. Generate ${invoiceTerm} invoices to bill every student in a class.`
                }
                action={
                  <Button type="button" onClick={() => openGenerate(invoiceTerm)}>
                    <ReceiptText className="size-4" aria-hidden="true" />
                    Generate Term Invoices
                  </Button>
                }
              />
            ) : (
              <>
                <p className="mb-3 text-[12px] font-medium text-muted-foreground">
                  Showing {filteredInvoices.length} of {invoices.length} invoices
                </p>
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Invoice</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Term</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredInvoices.map((invoice) => (
                        <TableRow key={invoice.id}>
                          <TableCell className="font-semibold text-navy tabular-nums">{invoice.id}</TableCell>
                          <TableCell>
                            <p className="font-medium text-navy">{invoice.studentName}</p>
                            <p className="text-[12px] text-muted-foreground">{invoice.className}</p>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{invoice.term}</TableCell>
                          <TableCell className="text-muted-foreground tabular-nums">{formatDate(invoice.dueDate)}</TableCell>
                          <TableCell className="text-right font-semibold text-navy tabular-nums">
                            {formatNaira(invoice.amount)}
                          </TableCell>
                          <TableCell>
                            <FeeStatusBadge status={invoice.status} />
                          </TableCell>
                          <TableCell className="text-right">
                            {invoice.status === "Paid" ? (
                              <span className="text-[12px] font-medium text-muted-foreground">Settled</span>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={reminderMutation.isPending}
                                onClick={() =>
                                  reminderMutation.mutate({
                                    invoiceId: invoice.id,
                                    studentName: invoice.studentName,
                                  })
                                }
                              >
                                <BellRing className="size-3.5" aria-hidden="true" />
                                Remind
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <ul className="space-y-2.5 md:hidden">
                  {filteredInvoices.map((invoice) => (
                    <li key={invoice.id} className="rounded-xl border border-border bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-navy">{invoice.studentName}</p>
                          <p className="mt-0.5 text-[12px] text-muted-foreground">
                            {invoice.id} • {invoice.className} • {invoice.term}
                          </p>
                        </div>
                        <FeeStatusBadge status={invoice.status} />
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold text-navy tabular-nums">{formatNaira(invoice.amount)}</p>
                          <p className="text-[12px] text-muted-foreground">Due {formatDate(invoice.dueDate)}</p>
                        </div>
                        {invoice.status === "Paid" ? (
                          <span className="text-[12px] font-medium text-muted-foreground">Settled</span>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={reminderMutation.isPending}
                            onClick={() =>
                              reminderMutation.mutate({
                                invoiceId: invoice.id,
                                studentName: invoice.studentName,
                              })
                            }
                          >
                            <BellRing className="size-3.5" aria-hidden="true" />
                            Remind
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* Fee Items                                                         */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="fee-items">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-navy">Term 1 Fee Schedule (JSS 1 – SS 3)</h2>
                <p className="text-[13px] text-muted-foreground">Per-term tuition and levies by school level.</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => openGenerate()}>
                <ReceiptText className="size-4" aria-hidden="true" />
                Generate Invoices
              </Button>
            </div>

            {feeItems.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No fee items configured"
                description="Fee items define the amount billed to each class when generating invoices."
              />
            ) : (
              <ul className="grid gap-3 md:grid-cols-3">
                {feeItems.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-border bg-background/60 p-4 transition-colors duration-[120ms] hover:border-emerald/35"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          {item.level}
                        </p>
                        <p className="mt-1 text-[24px] font-bold leading-tight tracking-[-0.02em] text-navy tabular-nums">
                          {formatNaira(item.amount)}
                        </p>
                      </div>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-[#047857]" aria-hidden="true">
                        <Wallet className="size-4" />
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{item.description}</p>
                    <p className="mt-3 text-[11px] font-medium text-muted-foreground/85">Billed per term</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* ------------------------------------------------------------------ */}
      {/* Generate Term Invoices dialog                                       */}
      {/* ------------------------------------------------------------------ */}
      <Dialog
        open={generateOpen}
        onOpenChange={(open) => {
          setGenerateOpen(open);
          if (!open) generateForm.reset(GENERATE_DEFAULTS);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]"
                aria-hidden="true"
              >
                <ReceiptText className="size-5" />
              </span>
              <div>
                <DialogTitle>Generate Term Invoices</DialogTitle>
                <DialogDescription>
                  Create Pending invoices for every student in the selected class. Payments are only marked Paid after
                  Paystack webhook verification.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form
            onSubmit={generateForm.handleSubmit((values) => generateMutation.mutate(values))}
            noValidate
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="generate-class">Class</Label>
                <Controller
                  control={generateForm.control}
                  name="className"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        const mapped = CLASS_FEE_ITEM[value];
                        if (mapped) generateForm.setValue("feeItemId", mapped);
                      }}
                    >
                      <SelectTrigger id="generate-class" aria-label="Class to invoice">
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
                <Label htmlFor="generate-term">Term</Label>
                <Controller
                  control={generateForm.control}
                  name="term"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        generateForm.setValue("dueDate", value === "Term 2" ? "2027-04-15" : "2027-08-15");
                      }}
                    >
                      <SelectTrigger id="generate-term" aria-label="Term">
                        <SelectValue placeholder="Choose term" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Term 2">Term 2 (2026/27)</SelectItem>
                        <SelectItem value="Term 3">Term 3 (2026/27)</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="generate-fee-item">Fee Item</Label>
              <Controller
                control={generateForm.control}
                name="feeItemId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="generate-fee-item"
                      aria-label="Fee item"
                      aria-invalid={Boolean(generateErrors.feeItemId)}
                    >
                      <SelectValue placeholder="Choose fee item" />
                    </SelectTrigger>
                    <SelectContent>
                      {feeItems.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.level} — {formatNaira(item.amount)} ({item.description})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {generateErrors.feeItemId ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {generateErrors.feeItemId.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="generate-due-date">Due Date</Label>
              <Input
                id="generate-due-date"
                type="date"
                aria-invalid={Boolean(generateErrors.dueDate)}
                {...generateForm.register("dueDate")}
              />
              {generateErrors.dueDate ? (
                <p role="alert" className="text-[12px] font-medium text-destructive">
                  {generateErrors.dueDate.message}
                </p>
              ) : null}
            </div>

            <div className="rounded-xl border border-border bg-background/70 p-3.5 text-[13px] leading-relaxed text-muted-foreground">
              <p className="font-semibold text-navy">
                {generateTerm} invoices • {generateClass}
              </p>
              <p className="mt-1">
                {feeItems.find((item) => item.id === generateFeeItemId)
                  ? `Each student will be billed ${formatNaira(
                      feeItems.find((item) => item.id === generateFeeItemId)?.amount ?? 0,
                    )}.`
                  : "Choose a fee item to preview the invoice amount."}{" "}
                Existing invoices for the same class and term are never duplicated.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGenerateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={generateMutation.isPending}>
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Generating...
                  </>
                ) : (
                  <>
                    <ReceiptText className="size-4" aria-hidden="true" />
                    Generate Invoices
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ReceiptSheet open={receiptOpen} onOpenChange={setReceiptOpen} receipt={receipt} />
    </div>
  );
}

/** Shared helper for pages that only need a status label. */
export const feeStatusLabel: Record<FeeStatus, string> = {
  Paid: "Paid",
  Pending: "Pending",
  Partial: "Partial",
  Overdue: "Overdue",
};

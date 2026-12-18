import { useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  Clock,
  Loader2,
  Megaphone,
  RefreshCw,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { DAYS, mockApi, PERIODS, type TeacherMessage } from "@/lib/mock";
import { DAY_FULL_NAME, periodStartLabel } from "@/lib/portal";
import { cn, formatDate } from "@/lib/utils";
import type { TimetableSlot } from "@/types";

const messageSchema = z.object({
  className: z.string().min(1, "Choose a class to message."),
  title: z.string().trim().min(3, "Give your message a short title (at least 3 characters).").max(90, "Keep the title under 90 characters."),
  body: z.string().trim().min(10, "Write a message of at least 10 characters.").max(600, "Keep the message under 600 characters."),
});

type MessageValues = z.infer<typeof messageSchema>;

const MESSAGE_DEFAULTS: MessageValues = {
  className: "JSS 2A",
  title: "",
  body: "",
};

const DAY_ORDER: Record<TimetableSlot["day"], number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
};

export default function TeacherSchedulePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const scheduleQuery = useQuery({
    queryKey: ["teacher-schedule"],
    queryFn: () => mockApi.getTeacherSchedule(),
  });

  const messagesQuery = useQuery({
    queryKey: ["teacher-messages"],
    queryFn: () => mockApi.listTeacherMessages(),
  });

  const form = useForm<MessageValues>({
    resolver: zodResolver(messageSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: MESSAGE_DEFAULTS,
  });

  const selectedClass = form.watch("className");
  const messageBody = form.watch("body");

  const classes = useMemo(() => scheduleQuery.data?.classes ?? [], [scheduleQuery.data]);
  const slots = useMemo(() => {
    const list = scheduleQuery.data?.slots ?? [];
    return [...list].sort((a, b) => {
      const dayDiff = DAY_ORDER[a.day] - DAY_ORDER[b.day];
      return dayDiff !== 0 ? dayDiff : a.period - b.period;
    });
  }, [scheduleQuery.data]);

  const grouped = useMemo(() => {
    return DAYS.map((day) => ({
      day,
      label: DAY_FULL_NAME[day],
      slots: slots.filter((slot) => slot.day === day),
    }));
  }, [slots]);

  const selectedClassInfo = classes.find((item) => item.name === selectedClass);
  const recipientCount = selectedClassInfo?.studentCount ?? 38;
  const messages = useMemo(
    () =>
      [...(messagesQuery.data ?? [])].sort((a, b) => b.sentAt.localeCompare(a.sentAt)),
    [messagesQuery.data],
  );

  const sendMutation = useMutation({
    mutationFn: (values: MessageValues) => mockApi.sendTeacherMessage(values),
    onSuccess: (created, values) => {
      queryClient.setQueryData<TeacherMessage[]>(["teacher-messages"], (previous) => [
        created,
        ...(previous ?? []).filter((item) => item.id !== created.id),
      ]);
      queryClient.invalidateQueries({ queryKey: ["teacher-messages"] });
      toast({
        title: `Message sent to ${created.recipients} ${created.className} parents.`,
        description: `${values.title.trim()} • Parents will receive it in the portal and by SMS.`,
      });
      form.reset({ ...MESSAGE_DEFAULTS, className: values.className });
    },
    onError: (error) => {
      toast({
        title: "Could not send message",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const onSubmit = (values: MessageValues) => {
    sendMutation.mutate(values);
  };

  const pending = sendMutation.isPending;
  const selectedPeriod = (periodIndex: number) =>
    PERIODS.find((period) => period.index === periodIndex);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Schedule & Parents"
        description={
          scheduleQuery.data
            ? `${scheduleQuery.data.teacher.name} • ${slots.length} weekly periods • Parent messaging`
            : "Weekly timetable and class parent messaging"
        }
        backTo="/teacher/dashboard"
        backLabel="Teacher Dashboard"
      />

      <Tabs defaultValue="timetable" className="gap-4">
        <TabsList>
          <TabsTrigger value="timetable">
            <CalendarDays aria-hidden="true" />
            My Weekly Timetable
          </TabsTrigger>
          <TabsTrigger value="announcements">
            <Megaphone aria-hidden="true" />
            Class Announcements
          </TabsTrigger>
        </TabsList>

        {/* Weekly timetable */}
        <TabsContent value="timetable" className="space-y-4">
          {scheduleQuery.isLoading ? (
            <ListSkeleton rows={5} />
          ) : scheduleQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <AlertTitle>Could not load your timetable</AlertTitle>
                  <AlertDescription>Check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => scheduleQuery.refetch()}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Retry
                </Button>
              </div>
            </Alert>
          ) : slots.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No periods scheduled yet"
              description="Once the school admin assigns your subjects to the timetable, your weekly periods will appear here."
            />
          ) : (
            <>
              <Card className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <h2 className="text-base font-semibold text-navy">
                    {scheduleQuery.data?.teacher.name}&apos;s Weekly Timetable
                  </h2>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">
                    {slots.length} periods across {grouped.filter((group) => group.slots.length > 0).length} school
                    days
                  </p>
                </div>
                <Badge variant="navy">
                  <Clock aria-hidden="true" />
                  {PERIODS[0]?.time.split(/[–-]/)[0]?.trim()} – {PERIODS[PERIODS.length - 1]?.time.split(/[–-]/)[1]?.trim()}
                </Badge>
              </Card>

              <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
                {grouped.map((group) => (
                  <Card key={group.day} className="flex flex-col p-4">
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
                      <h3 className="text-sm font-semibold text-navy">{group.label}</h3>
                      <Badge variant={group.slots.length > 0 ? "default" : "muted"}>
                        {group.slots.length} {group.slots.length === 1 ? "period" : "periods"}
                      </Badge>
                    </div>

                    {group.slots.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-4 text-center text-[12px] text-muted-foreground">
                        No classes scheduled.
                      </p>
                    ) : (
                      <ul className="space-y-2.5">
                        {group.slots.map((slot) => {
                          const period = selectedPeriod(slot.period);
                          return (
                            <li
                              key={slot.id}
                              className={cn(
                                "rounded-xl border border-border bg-background/50 p-3",
                                slot.period === 1 && "border-l-[3px] border-l-emerald",
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-navy">{slot.subject}</p>
                                  <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                                    {slot.className}
                                  </p>
                                </div>
                                <Badge variant="muted" className="shrink-0 text-[11px]">
                                  {period?.label ?? `Period ${slot.period}`}
                                </Badge>
                              </div>
                              <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-navy">
                                <Clock className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                                {periodStartLabel(slot.period)} – {period?.time.split(/[–-]/)[1]?.trim() ?? ""}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Card>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* Parent messaging */}
        <TabsContent value="announcements" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="p-4 sm:p-5 lg:col-span-3">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-navy">
                  Message {selectedClass || "Class"} Parents
                </h2>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  Send a short class notice to the parents and guardians of students in your class.
                </p>
              </div>

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="message-class">Class</Label>
                  <Controller
                    control={form.control}
                    name="className"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          id="message-class"
                          aria-label="Class to message"
                          aria-invalid={form.formState.errors.className ? true : undefined}
                          ref={field.ref}
                        >
                          <SelectValue placeholder="Choose class" />
                        </SelectTrigger>
                        <SelectContent>
                          {(classes.length > 0
                            ? classes.map((item) => ({ name: item.name, count: item.studentCount }))
                            : [
                                { name: "JSS 2A", count: 38 },
                                { name: "SS 1B", count: 34 },
                                { name: "Primary 5A", count: 32 },
                              ]
                          ).map((item) => (
                            <SelectItem key={item.name} value={item.name}>
                              {item.name} ({item.count} Parents)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {form.formState.errors.className ? (
                    <p role="alert" className="text-[12px] font-medium text-destructive">
                      {form.formState.errors.className.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="message-title">Title</Label>
                  <Input
                    id="message-title"
                    placeholder="e.g. Basic Science Practical Reminder"
                    aria-invalid={form.formState.errors.title ? true : undefined}
                    aria-describedby={form.formState.errors.title ? "message-title-error" : undefined}
                    {...form.register("title")}
                  />
                  {form.formState.errors.title ? (
                    <p id="message-title-error" role="alert" className="text-[12px] font-medium text-destructive">
                      {form.formState.errors.title.message}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="message-body">Message</Label>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {messageBody.trim().length}/600
                    </span>
                  </div>
                  <Textarea
                    id="message-body"
                    rows={4}
                    placeholder="Write a clear, short message for parents…"
                    aria-invalid={form.formState.errors.body ? true : undefined}
                    aria-describedby={form.formState.errors.body ? "message-body-error" : undefined}
                    {...form.register("body")}
                  />
                  {form.formState.errors.body ? (
                    <p id="message-body-error" role="alert" className="text-[12px] font-medium text-destructive">
                      {form.formState.errors.body.message}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <Users className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                    Sends to {recipientCount} {selectedClass || "class"} parents
                  </p>
                  <Button type="submit" disabled={pending} className="min-h-11 w-full sm:w-auto">
                    {pending ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="size-4" aria-hidden="true" />
                        Send to {recipientCount} Parents
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Card>

            <div className="space-y-3 lg:col-span-2">
              <Card className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-[#047857]"
                    aria-hidden="true"
                  >
                    <Megaphone className="size-[18px]" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-navy">Private class channel</h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                      Messages only reach parents of students in the selected class. They appear as portal
                      notifications and are logged in <span className="font-medium text-navy">Recently Sent</span>.
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-4 sm:p-5">
                <h2 className="mb-3 text-base font-semibold text-navy">Recently Sent</h2>
                {messagesQuery.isLoading ? (
                  <ListSkeleton rows={2} />
                ) : messagesQuery.isError ? (
                  <Alert variant="destructive">
                    <AlertCircle aria-hidden="true" />
                    <div className="flex flex-1 flex-col gap-2">
                      <div>
                        <AlertTitle>Could not load sent messages</AlertTitle>
                        <AlertDescription>Check your connection and try again.</AlertDescription>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-fit"
                        onClick={() => messagesQuery.refetch()}
                      >
                        <RefreshCw className="size-4" aria-hidden="true" />
                        Retry
                      </Button>
                    </div>
                  </Alert>
                ) : messages.length === 0 ? (
                  <EmptyState
                    icon={Megaphone}
                    title="No messages sent yet"
                    description="Class notices you send to parents will be listed here for your records."
                    className="py-7"
                  />
                ) : (
                  <ul className="space-y-2.5">
                    {messages.map((message) => (
                      <li
                        key={message.id}
                        className="rounded-xl border border-border bg-background/50 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-navy">{message.title}</p>
                          <Badge variant="navy" className="shrink-0">
                            {message.className}
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                          {message.body}
                        </p>
                        <p className="mt-2.5 text-[12px] text-muted-foreground">
                          {formatDate(message.sentAt)} • {message.recipients} parents
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

import { useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Loader2, Megaphone, Send, Users } from "lucide-react";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { mockApi, STUDENT_CLASSES } from "@/lib/mock";
import { formatDate } from "@/lib/utils";
import type { Announcement } from "@/types";

const audienceSchema = z
  .object({
    audienceType: z.enum(["whole-school", "parents", "specific-class"]),
    className: z.string(),
    subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(90, "Keep the subject under 90 characters."),
    message: z.string().trim().min(10, "Message must be at least 10 characters.").max(600, "Keep the message under 600 characters."),
  })
  .refine((values) => values.audienceType !== "specific-class" || values.className.length > 0, {
    message: "Choose a class for this audience.",
    path: ["className"],
  });

type FormValues = z.infer<typeof audienceSchema>;

const audienceOptions = [
  { value: "whole-school", label: "Whole School (Parents, Students & Staff)" },
  { value: "parents", label: "All Parents (~500)" },
  { value: "specific-class", label: "Specific Class Parents Only" },
] as const;

export default function AdminAnnouncementsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const announcementsQuery = useQuery({ queryKey: ["announcements"], queryFn: () => mockApi.listAnnouncements() });
  const classesQuery = useQuery({ queryKey: ["classes"], queryFn: () => mockApi.listClasses() });

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(audienceSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      audienceType: "parents",
      className: "JSS 2A",
      subject: "",
      message: "",
    },
  });

  const audienceType = watch("audienceType");
  const className = watch("className");

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cls of classesQuery.data ?? []) map.set(cls.name, cls.studentCount);
    return map;
  }, [classesQuery.data]);

  const recipientInfo = useMemo(() => {
    if (audienceType === "whole-school") {
      return { count: 980, label: "Parents, students and staff", audienceKey: "whole-school" as const };
    }
    if (audienceType === "parents") {
      return { count: 492, label: "All parents across the school", audienceKey: "parents" as const };
    }
    const count = classCounts.get(className) ?? 38;
    return { count, label: `${className} parents only`, audienceKey: "specific-class" as const };
  }, [audienceType, className, classCounts]);

  const publishMutation = useMutation({
    mutationFn: (values: FormValues) =>
      mockApi.publishAnnouncement({
        title: values.subject,
        body: values.message,
        audienceType: values.audienceType,
        className: values.audienceType === "specific-class" ? values.className : undefined,
      }),
    onSuccess: (created) => {
      queryClient.setQueryData<Announcement[]>(["announcements"], (previous) => [created, ...(previous ?? [])]);
      reset({ audienceType: "parents", className: "JSS 2A", subject: "", message: "" });
      toast({
        title: "Announcement published",
        description: `Queued for SMS/Push delivery to ${created.recipients} recipients (${created.audience}).`,
      });
    },
    onError: (error) => {
      toast({
        title: "Could not publish announcement",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    },
  });

  const onSubmit = async (values: FormValues) => {
    await publishMutation.mutateAsync(values);
  };

  const announcements = announcementsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Announcements"
        description="Send one clear message to the right audience and follow delivery across SMS and push."
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Card>
          <CardHeader className="flex-row items-start gap-3 space-y-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-soft text-[#047857]" aria-hidden="true">
              <Megaphone className="size-5" />
            </span>
            <div>
              <CardTitle>Compose Announcement</CardTitle>
              <CardDescription>Write once — parents receive it by SMS and push notification.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="audience">Target Audience</Label>
                <Controller
                  control={control}
                  name="audienceType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="audience" aria-label="Target audience">
                        <SelectValue placeholder="Choose audience" />
                      </SelectTrigger>
                      <SelectContent>
                        {audienceOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Badge variant="navy">
                    <Users aria-hidden="true" />
                    {recipientInfo.count} recipients
                  </Badge>
                  <span className="text-[12px] text-muted-foreground">{recipientInfo.label}</span>
                </div>
              </div>

              {audienceType === "specific-class" ? (
                <div className="animate-surface-enter space-y-1.5">
                  <Label htmlFor="audience-class">Class</Label>
                  <Controller
                    control={control}
                    name="className"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="audience-class" aria-label="Class audience" aria-invalid={Boolean(errors.className)}>
                          <SelectValue placeholder="Choose a class" />
                        </SelectTrigger>
                        <SelectContent>
                          {STUDENT_CLASSES.map((name) => (
                            <SelectItem key={name} value={name}>
                              {name} Parents Only ({classCounts.get(name) ?? 0})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.className ? (
                    <p role="alert" className="text-[12px] font-medium text-destructive">
                      {errors.className.message}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="announcement-subject">Subject</Label>
                <Input
                  id="announcement-subject"
                  placeholder="e.g. First Term Resumption & Fee Reminder"
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={errors.subject ? "announcement-subject-error" : undefined}
                  {...register("subject")}
                />
                {errors.subject ? (
                  <p id="announcement-subject-error" role="alert" className="text-[12px] font-medium text-destructive">
                    {errors.subject.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="announcement-message">Message</Label>
                <Textarea
                  id="announcement-message"
                  rows={5}
                  placeholder="Write a short, clear message for parents and students..."
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? "announcement-message-error" : undefined}
                  {...register("message")}
                />
                {errors.message ? (
                  <p id="announcement-message-error" role="alert" className="text-[12px] font-medium text-destructive">
                    {errors.message.message}
                  </p>
                ) : (
                  <p className="text-[12px] text-muted-foreground">
                    Delivered as an SMS and in-app notification. Keep it under 3 short sentences where possible.
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={isSubmitting || publishMutation.isPending}>
                {isSubmitting || publishMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Send className="size-4" aria-hidden="true" />
                    Publish Announcement
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Published Announcements</CardTitle>
              <CardDescription>Most recent messages sent to families</CardDescription>
            </div>
            <Badge variant="muted">{announcements.length} sent</Badge>
          </CardHeader>
          <CardContent>
            {announcementsQuery.isLoading ? (
              <ListSkeleton rows={3} />
            ) : announcementsQuery.isError ? (
              <Alert variant="destructive">
                <AlertCircle aria-hidden="true" />
                <div className="flex-1">
                  <AlertTitle>Could not load announcements</AlertTitle>
                  <AlertDescription>Please check your connection and try again.</AlertDescription>
                </div>
                <Button variant="outline" onClick={() => announcementsQuery.refetch()}>
                  Retry
                </Button>
              </Alert>
            ) : announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                description="Use the composer to send your first message to parents and students."
              />
            ) : (
              <ul className="space-y-3">
                {announcements.map((item) => (
                  <li key={item.id} className="animate-surface-enter rounded-xl border border-border bg-background/45 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={item.audienceType === "parents" ? "navy" : item.audienceType === "whole-school" ? "success" : "warning"}>
                        {item.audience}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                        <CheckCircle2 className="size-3.5 text-emerald" aria-hidden="true" />
                        {item.delivered} delivered
                      </span>
                    </div>
                    <h3 className="mt-2 text-[14px] font-semibold leading-snug text-navy">{item.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{item.body}</p>
                    <p className="mt-2 text-[11px] font-medium text-muted-foreground/85">Sent {formatDate(item.sentAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

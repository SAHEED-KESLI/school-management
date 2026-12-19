import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BellOff, CheckCheck, ChevronRight, CreditCard, GraduationCap, Megaphone, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/features/PageHeader";
import { EmptyState } from "@/components/features/EmptyState";
import { ListSkeleton } from "@/components/features/PageSkeleton";
import { useNotificationsQuery } from "@/hooks/use-notifications";
import { useToast } from "@/hooks/use-toast";
import { mockApi } from "@/lib/mock";
import { useAuth, homePathForRole } from "@/app/auth-context";
import { cn } from "@/lib/utils";
import type { AppNotification, NotificationKind } from "@/types";

const kindMeta: Record<NotificationKind, { icon: typeof CreditCard; tile: string }> = {
  payment: { icon: CreditCard, tile: "bg-emerald-soft text-[#047857]" },
  results: { icon: GraduationCap, tile: "bg-navy-soft text-navy" },
  attendance: { icon: UserCheck, tile: "bg-amber-soft text-[#92400e]" },
  general: { icon: Megaphone, tile: "bg-muted text-slate-600" },
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const notificationsQuery = useNotificationsQuery();
  const [tab, setTab] = useState<"all" | "unread">("all");

  const notifications = useMemo(() => notificationsQuery.data ?? [], [notificationsQuery.data]);
  const unreadCount = notifications.filter((item) => !item.read).length;

  const markAllMutation = useMutation({
    mutationFn: () => mockApi.markAllNotificationsRead(),
    onSuccess: (updated) => {
      queryClient.setQueryData(["notifications"], updated);
      toast({ title: "All notifications marked as read", variant: "success" });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => mockApi.markNotificationRead(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(["notifications"], updated);
    },
  });

  const handleItemClick = (item: AppNotification) => {
    if (!item.read) markOneMutation.mutate(item.id);
  };

  const renderList = (items: AppNotification[]) => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={BellOff}
          title="You're all caught up"
          description="No unread notifications right now. New fee receipts, attendance updates and published results will appear here."
          action={
            <Button variant="outline" onClick={() => setTab("all")}>
              View all notifications
            </Button>
          }
        />
      );
    }

    return (
      <ul className="space-y-2.5">
        {items.map((item) => {
          const meta = kindMeta[item.kind] ?? { icon: BellOff, tile: "bg-muted text-muted-foreground" };
          const Icon = meta.icon;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleItemClick(item)}
                aria-label={item.read ? item.title : `${item.title} — unread, mark as read`}
                className={cn(
                  "transition-state group flex w-full items-start gap-3 rounded-xl border p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  item.read
                    ? "border-border bg-white hover:border-navy/20"
                    : "border-emerald/25 bg-[#f6fefb] hover:border-emerald/45",
                )}
              >
                <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", meta.tile)} aria-hidden="true">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={cn("text-sm text-navy", item.read ? "font-medium" : "font-semibold")}>{item.title}</span>
                    {!item.read ? <Badge variant="emerald" className="px-2 py-0 text-[10px]">Unread</Badge> : null}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">{item.body}</span>
                  <span className="mt-1.5 block text-[11px] font-medium text-muted-foreground/85">{item.time}</span>
                </span>
                <ChevronRight
                  className="mt-2.5 size-4 shrink-0 text-muted-foreground/60 transition-transform duration-[120ms] group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const unreadItems = notifications.filter((item) => !item.read);

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="transition-state inline-flex min-h-11 items-center gap-1.5 rounded-md text-[13px] font-semibold text-muted-foreground outline-none hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back
      </button>

      <PageHeader
        title="Notifications"
        description="Fee receipts, published results and school updates in one calm place."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => markAllMutation.mutate()}
              disabled={unreadCount === 0 || markAllMutation.isPending}
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              {markAllMutation.isPending ? "Marking..." : "Mark all read"}
            </Button>
            <Button asChild>
              <Link to={homePathForRole(user?.role)}>Go to Dashboard</Link>
            </Button>
          </>
        }
      />

      <Card className="p-4 sm:p-5">
        {notificationsQuery.isLoading ? (
          <ListSkeleton rows={4} />
        ) : (
          <Tabs value={tab} onValueChange={(value) => setTab(value as "all" | "unread")}>
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="all" className="flex-1 sm:flex-none">
                All
                <Badge variant="muted" className="px-1.5 py-0 text-[10px]">
                  {notifications.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="unread" className="flex-1 sm:flex-none">
                Unread
                {unreadCount > 0 ? (
                  <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                    {unreadCount}
                  </Badge>
                ) : null}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all" className="mt-4">
              {renderList(notifications)}
            </TabsContent>
            <TabsContent value="unread" className="mt-4">
              {renderList(unreadItems)}
            </TabsContent>
          </Tabs>
        )}
      </Card>
    </div>
  );
}

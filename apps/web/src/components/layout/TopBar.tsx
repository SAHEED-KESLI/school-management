import { useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, LogOut, Menu, School } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/app/auth-context";
import { useNotificationsQuery } from "@/hooks/use-notifications";
import { pageTitleForPath, roleMeta } from "./nav";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface TopBarProps {
  /** Show the hamburger menu button on mobile (Admin layout). */
  onOpenMenu?: () => void;
  className?: string;
}

/**
 * Sticky top app bar (64px).
 * Desktop: page title + portal label | term chip, bell, profile.
 * Mobile: optional menu button, logo + page title | bell, avatar menu.
 */
export function TopBar({ onOpenMenu, className }: TopBarProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const headerRef = useRef<HTMLElement>(null);
  const notificationsQuery = useNotificationsQuery();
  const unreadCount = (notificationsQuery.data ?? []).filter((item) => !item.read).length;

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      gsap.fromTo(
        headerRef.current,
        { autoAlpha: 0, y: -12 },
        { autoAlpha: 1, y: 0, duration: 0.45, ease: EASE_ENTER, clearProps: "all" },
      );
    },
    { scope: headerRef },
  );

  const title = pageTitleForPath(location.pathname);
  const portalLabel = user ? roleMeta[user.role].portalLabel : "School Portal";

  const handleSignOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-white/95 px-4 sm:px-6 lg:px-8",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {onOpenMenu ? (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="transition-state flex size-11 shrink-0 items-center justify-center rounded-lg text-navy outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          >
            <Menu className="size-5" />
          </button>
        ) : null}
        <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy text-emerald" aria-hidden="true">
            <School className="size-5" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[14px] font-bold text-navy">{title}</p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">{portalLabel} · Term 1</p>
          </div>
        </div>
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-[19px] font-bold leading-tight tracking-[-0.01em] text-navy">{title}</p>
          <p className="mt-0.5 truncate text-[12px] font-medium text-muted-foreground">
            {portalLabel} · 2026/2027 Academic Session · First Term
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <span className="hidden items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-[12px] font-medium text-muted-foreground xl:inline-flex">
          <span className="size-1.5 rounded-full bg-emerald" aria-hidden="true" />
          2026/2027 · Term 1
        </span>

        <Link
          to="/notifications"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
          className="transition-state relative flex size-11 items-center justify-center rounded-lg text-navy outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Bell className="size-5" />
          {unreadCount > 0 ? (
            <span className="animate-pop-in absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[10px] font-bold leading-4 text-[#451a03]">
              {unreadCount}
            </span>
          ) : null}
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="transition-state flex min-h-11 items-center gap-2.5 rounded-lg px-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring sm:px-2"
            >
              <Avatar className="size-9">
                <AvatarFallback className="bg-navy text-white">{user?.initials ?? "LS"}</AvatarFallback>
              </Avatar>
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-[13px] font-semibold text-navy">{user?.name}</span>
                <span className="block text-[11px] font-medium text-muted-foreground">{user?.roleLabel}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="font-normal">
              <span className="block text-[13px] font-semibold text-navy">{user?.name}</span>
              <span className="block truncate text-[12px] text-muted-foreground">{user?.email}</span>
              <span className="mt-1 inline-flex rounded-full bg-navy-soft px-2 py-0.5 text-[11px] font-semibold text-navy">
                {user?.roleLabel}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/notifications">
                <Bell />
                Notifications
                {unreadCount > 0 ? (
                  <span className="ml-auto rounded-full bg-amber px-1.5 text-[11px] font-bold text-[#451a03]">{unreadCount}</span>
                ) : null}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleSignOut} className="text-destructive focus:bg-danger-soft focus:text-destructive">
              <LogOut className="!text-destructive" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
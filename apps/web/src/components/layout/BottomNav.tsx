import { useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import type { NavItem } from "./nav";
import { useAuth } from "@/app/auth-context";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface BottomNavProps {
  items: NavItem[];
}

/** Fixed mobile bottom navigation (64px, ≥44px touch targets). */
export function BottomNav({ items }: BottomNavProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const list = listRef.current;
      if (!list) return;
      const listItems = Array.from(list.children);
      gsap.fromTo(
        listItems,
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.45, ease: EASE_ENTER, stagger: 0.06, delay: 0.05, clearProps: "all" },
      );
    },
    { scope: listRef },
  );

  const search = new URLSearchParams(location.search);
  const rawTab = search.get("tab");
  // Academics pages default to their first tab when ?tab= is missing.
  const activeTab =
    rawTab ??
    (location.pathname.startsWith("/student/academics")
      ? "timetable"
      : location.pathname.startsWith("/parent/academics")
        ? "results"
        : null);

  const handleSignOut = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/98 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul ref={listRef} className="mx-auto flex h-16 max-w-2xl items-stretch">
        {items.map((item) => {
          const Icon = item.icon;
          if (item.action === "logout") {
            return (
              <li key={item.label} className="flex-1">
                <button
                  type="button"
                  onClick={handleSignOut}
                  data-motion="calm"
                  className="transition-state flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground outline-none hover:text-destructive focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <LogOut className="size-5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          }

          return (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => {
                  // Tabs on Academics pages share the same pathname; use ?tab= to pick the active item.
                  const [itemPath, itemQuery] = item.to.split("?");
                  const itemTab = itemQuery ? new URLSearchParams(itemQuery).get("tab") : null;
                  const isSamePath = location.pathname === itemPath;
                  const active = itemTab ? isSamePath && activeTab === itemTab : isActive;
                  return cn(
                    "transition-state relative flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    active ? "text-primary" : "text-muted-foreground hover:text-navy",
                  );
                }}
              >
                {({ isActive }) => {
                  const [itemPath, itemQuery] = item.to.split("?");
                  const itemTab = itemQuery ? new URLSearchParams(itemQuery).get("tab") : null;
                  const isSamePath = location.pathname === itemPath;
                  const active = itemTab ? isSamePath && activeTab === itemTab : isActive;
                  return (
                    <>
                      {active ? (
                        <span className="absolute left-1/2 top-0 h-0.5 w-8 -translate-x-1/2 rounded-b-full bg-primary" aria-hidden="true" />
                      ) : null}
                      <Icon className="size-5" aria-hidden="true" />
                      <span className="max-w-full truncate">{item.label}</span>
                    </>
                  );
                }}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
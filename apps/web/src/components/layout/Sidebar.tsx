import { useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { BrandMark } from "./Brand";
import type { NavItem } from "./nav";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/app/auth-context";
import { EASE_ENTER, gsap, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface SidebarProps {
  items: NavItem[];
  className?: string;
  onNavigate?: () => void;
}

/** Fixed desktop sidebar (Navy, 240px) for Admin and staff portals. */
export function Sidebar({ items, className, onNavigate }: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const asideRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const aside = asideRef.current;
      if (!aside) return;
      const blocks = Array.from(aside.children);
      const navLinks = navRef.current ? Array.from(navRef.current.children) : [];

      gsap.fromTo(
        blocks,
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.5, ease: EASE_ENTER, stagger: 0.08, clearProps: "all" },
      );
      gsap.fromTo(
        navLinks,
        { autoAlpha: 0, x: -14 },
        { autoAlpha: 1, x: 0, duration: 0.45, ease: EASE_ENTER, stagger: 0.05, delay: 0.12, clearProps: "all" },
      );
    },
    { scope: asideRef },
  );

  const handleSignOut = () => {
    onNavigate?.();
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside ref={asideRef} className={cn("flex h-full w-60 shrink-0 flex-col bg-navy text-white", className)} aria-label="Primary navigation">
      <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
        <BrandMark tone="dark" subtitle="Lagos • Term 1" />
      </div>

      <nav ref={navRef} className="flex-1 space-y-1 overflow-y-auto p-3">
        {items.map((item) => {
          const Icon = item.icon;
          const isAcademics = item.to.startsWith("/parent/academics") || item.to.startsWith("/student/academics");
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive: navActive }) => {
                const isActive = isAcademics ? location.pathname.startsWith(item.to.split("?")[0]!) : navActive;
                return cn(
                  "transition-state relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald",
                  isActive ? "bg-emerald/20 text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
                );
              }}
            >
              {({ isActive: navActive }) => {
                const isActive = isAcademics ? location.pathname.startsWith(item.to.split("?")[0]!) : navActive;
                return (
                  <>
                    {isActive ? (
                      <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-emerald" aria-hidden="true" />
                    ) : null}
                    <Icon className={cn("size-[18px] shrink-0", isActive ? "text-emerald" : "text-white/55")} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-1 py-2">
          <Avatar className="size-9 shrink-0">
            <AvatarFallback className="bg-white/12 text-white">{user?.initials ?? "LS"}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{user?.name ?? "Guest"}</p>
            <p className="truncate text-[11px] font-medium text-white/55">{user?.roleLabel ?? "Visitor"}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          data-motion="calm"
          className="transition-state mt-1 flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-emerald"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Switch Role / Sign Out
        </button>
      </div>
    </aside>
  );
}
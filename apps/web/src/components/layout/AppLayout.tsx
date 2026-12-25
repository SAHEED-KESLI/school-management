import { useState } from "react";
import { Outlet } from "react-router-dom";
import { X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";
import { sidebarNavForRole, bottomNavForRole } from "./nav";
import { useAuth } from "@/app/auth-context";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PageTransition } from "@/lib/motion";

/** Admin shell: fixed navy sidebar on desktop, bottom nav on mobile. */
export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { role } = useAuth();
  const sidebarItems = sidebarNavForRole(role ?? "admin");
  const bottomItems = bottomNavForRole(role ?? "admin");

  return (
    <div className="min-h-dvh bg-background">
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex">
        <Sidebar items={sidebarItems} />
      </div>

      <div className="flex min-h-dvh flex-col lg:pl-60">
        <TopBar onOpenMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pb-10">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>

      <BottomNav items={bottomItems} />

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="right"
          showClose={false}
          className="w-[280px] max-w-[85vw] border-0 bg-navy p-0 text-white sm:max-w-[280px]"
        >
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>
          <SheetDescription className="sr-only">Browse all admin sections</SheetDescription>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="transition-state absolute right-3 top-2.5 z-10 flex size-11 items-center justify-center rounded-lg text-white/70 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-emerald"
          >
            <X className="size-5" />
          </button>
          <Sidebar items={sidebarItems} className="w-full" onNavigate={() => setMobileMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
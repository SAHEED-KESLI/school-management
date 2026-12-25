import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { BottomNav } from "./BottomNav";
import { bottomNavForRole, sidebarNavForRole } from "./nav";
import { useAuth } from "@/app/auth-context";
import { PageTransition } from "@/lib/motion";

/**
 * Teacher / Parent / Student shell.
 * Mobile-first: top app bar + fixed bottom navigation.
 * Desktop (lg+): same navy sidebar as Admin for comfortable wide-screen use.
 */
export function MobileLayout() {
  const { role } = useAuth();
  const activeRole = role ?? "student";
  const items = sidebarNavForRole(activeRole);
  const bottomItems = bottomNavForRole(activeRole);

  return (
    <div className="min-h-dvh bg-background">
      <div className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex">
        <Sidebar items={items} />
      </div>

      <div className="flex min-h-dvh flex-col lg:pl-60">
        <TopBar />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-6 lg:max-w-[1100px] lg:px-8 lg:pb-10">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>

      <BottomNav items={bottomItems} />
    </div>
  );
}
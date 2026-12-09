"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { NavProgress } from "./nav-progress";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { CLIENT_COLOURS } from "@/lib/brand";
import { apiGet } from "@/lib/client/api";
import { UPDATE_COUNT_KEY } from "@/lib/client/update-count";
import { useMe } from "@/lib/client/use-me";

/** Remembers the collapsed menu per browser (a convenience; it never fails the page if storage is unavailable). */
const COLLAPSED_KEY = "sidebar-collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const me = useMe().data;
  const user = me?.user ?? "";
  const role = me?.role ?? "";
  // Re-read on every page change (it was part of each server render before), in the background.
  const count = useQuery({ queryKey: UPDATE_COUNT_KEY, queryFn: () => apiGet<{ updates: number }>("/api/sources/update-count"), staleTime: 0 });
  const { refetch } = count;
  const firstPath = useRef(pathname);
  useEffect(() => { if (pathname !== firstPath.current) void refetch(); }, [pathname, refetch]);
  const badges = { updates: count.data?.updates ?? 0 };
  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1"); } catch { /* storage unavailable: stay expanded */ }
  }, []);
  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem(COLLAPSED_KEY, c ? "0" : "1"); } catch { /* not remembered */ }
    return !c;
  });

  return (
    <div className="relative flex h-dvh overflow-hidden">
      <NavProgress />
      {/* GSK Living Gradient as a thin line along the top of the app. */}
      {CLIENT_COLOURS && <div aria-hidden className="gsk-gradient pointer-events-none absolute inset-x-0 top-0 z-40 h-[3px]" />}
      <div className="hidden lg:block">
        <Sidebar badges={badges} role={role} collapsed={collapsed} onToggle={toggle} />
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-[#0c1b33]/30" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 shadow-pop">
            <Sidebar badges={badges} role={role} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} role={role} onMenu={() => setMobileOpen(true)} />
        <main className="scrollbar-thin flex-1 overflow-y-auto overscroll-contain">{children}</main>
      </div>
    </div>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import { warmRoute } from "@/lib/client/prefetch";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_TAGLINE, CLIENT_COLOURS } from "@/lib/brand";
import { NAV } from "./nav";

/**
 * Left navigation. `collapsed` narrows it to icons only (labels as tooltips, counts as a dot); `onToggle` shows the
 * collapse button. The mobile drawer always opens expanded and has no toggle.
 */
/** Menu colours: the theme's surface; with CLIENT_COLOURS, GSK style: white menu, black text, orange marker. */
const S = CLIENT_COLOURS
  ? {
      aside: "border-r border-border bg-surface", line: "border-border", toggle: "text-muted hover:bg-surface-3 hover:text-fg",
      section: "text-subtle", active: "bg-accent-soft font-semibold text-fg shadow-[inset_3px_0_0_var(--highlight)]",
      idle: "text-fg-2 hover:bg-surface-3 hover:text-fg", iconActive: "text-highlight", iconIdle: "text-muted group-hover:text-fg-2",
      dot: "bg-highlight", badge: "bg-highlight text-black", footer: "text-subtle", footerHead: "text-fg",
    }
  : {
      aside: "border-r border-border bg-surface", line: "border-border", toggle: "text-muted hover:bg-surface-3 hover:text-fg",
      section: "text-subtle", active: "bg-accent-soft text-accent shadow-[inset_2px_0_0_var(--highlight)]",
      idle: "text-fg-2 hover:bg-surface-3 hover:text-fg", iconActive: "text-accent", iconIdle: "text-muted group-hover:text-fg-2",
      dot: "bg-warning", badge: "bg-warning-soft text-warning", footer: "text-subtle", footerHead: "text-muted",
    };

export function Sidebar({ badges, role, onNavigate, collapsed = false, onToggle }: {
  badges: { updates: number }; role?: string; onNavigate?: () => void; collapsed?: boolean; onToggle?: () => void;
}) {
  const pathname = usePathname();
  const qc = useQueryClient();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // At the top: beside the name when expanded, alone when collapsed.
  const toggle = onToggle && (
    <Tooltip side="right" content={collapsed ? "Expand menu" : "Collapse menu"}>
      <button
        type="button" onClick={onToggle} aria-label={collapsed ? "Expand menu" : "Collapse menu"} aria-expanded={!collapsed}
        className={cn("grid size-8 shrink-0 cursor-pointer place-items-center rounded-md transition-colors", S.toggle)}
      >
        {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
      </button>
    </Tooltip>
  );
  return (
    <aside className={cn("flex h-full flex-col transition-[width] duration-200", S.aside, collapsed ? "w-[64px]" : "w-[268px]")}>
      <div className={cn("flex h-12 shrink-0 items-center border-b", S.line, collapsed ? "justify-center px-0" : "gap-2.5 pl-4 pr-2")}>
        {!collapsed && (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {/* The app mark (same as the tab icon), then the name. */}
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-md text-white shadow-sm", CLIENT_COLOURS ? "bg-brand-orange" : "bg-accent")}>
              <ShieldCheck className="size-4" strokeWidth={2.25} />
            </span>
            <span className="truncate text-[16px] font-bold leading-none tracking-[-0.01em] text-fg">{APP_NAME}</span>
          </div>
        )}
        {toggle}
      </div>
      <nav className={cn("scrollbar-thin flex flex-1 flex-col justify-evenly gap-3 overflow-y-auto py-4", collapsed ? "px-2" : "px-3")}>
        {NAV.map((group) => (
          <div key={group.section}>
            {collapsed
              ? <div className={cn("mx-2 mb-1.5 border-t", S.line)} aria-hidden />
              : <div className={cn("px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider", S.section)}>{group.section}</div>}
            {group.items.filter((item) => !item.adminOnly || role === "admin").map((item) => {
              const active = isActive(item.href);
              const count = item.badgeKey ? badges[item.badgeKey] : 0;
              const link = (
                <Link
                  key={item.href}
                  href={item.href}
                  // Default (partial) prefetch: only the loading skeleton is fetched ahead, so a click shows the page frame
                  // at once. A full prefetch rendered every sidebar page on the server at load, queuing ~10 heavy renders
                  // on the database ahead of the page the user actually clicked.
                  onMouseEnter={() => warmRoute(qc, item.href)}
                  onFocus={() => warmRoute(qc, item.href)}
                  onClick={onNavigate}
                  aria-label={collapsed ? item.label : undefined}
                  className={cn(
                    "group relative flex h-10 items-center rounded-md text-[14px] font-medium transition-colors",
                    collapsed ? "justify-center px-0" : "gap-3 px-2.5",
                    active ? S.active : S.idle,
                  )}
                >
                  <item.icon className={cn("size-[18px] shrink-0", active ? S.iconActive : S.iconIdle)} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {count > 0 && (collapsed
                    ? <span className={cn("absolute right-2 top-2 size-2 rounded-full", S.dot)} aria-hidden />
                    : <span title={`${count} update(s) ready to install`} className={cn("ml-auto rounded-[4px] px-1.5 text-[10px] font-semibold leading-4 tabular", S.badge)}>{count}</span>)}
                </Link>
              );
              return collapsed
                ? <Tooltip key={item.href} side="right" content={count > 0 ? `${item.label} (${count})` : item.label}>{link}</Tooltip>
                : link;
            })}
          </div>
        ))}
      </nav>
      {!collapsed && (
        <div className={cn("border-t px-4 py-3 text-[11px] leading-snug", S.line, S.footer)}>
          <div className={cn("mb-1 font-semibold", S.footerHead)}>Prepared by EY</div>
          {APP_TAGLINE}
        </div>
      )}
    </aside>
  );
}

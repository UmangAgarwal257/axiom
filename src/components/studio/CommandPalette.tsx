"use client";

import {
  BellSimple,
  BookmarkSimple,
  CalendarCheck,
  ChartBar,
  ChatCircleText,
  Clock,
  FileText,
  GitBranch,
  MagnifyingGlass,
  Moon,
  NotePencil,
  Sun,
} from "@phosphor-icons/react";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-secondary flex w-full items-center justify-between px-3 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-2">
          <MagnifyingGlass className="h-3.5 w-3.5" weight="bold" />
          <span>Quick jump</span>
        </span>
        <kbd className="kbd-key">⌘K</kbd>
      </button>
    );
  }

  const items = [
    { label: "Tutor Workbench", href: "/workspace", icon: ChatCircleText },
    { label: "PDF Studio", href: "/pdf", icon: FileText },
    { label: "Learning Insights", href: "/insights", icon: ChartBar },
    { label: "Knowledge Graph", href: "/insights/knowledge-graph", icon: GitBranch },
    { label: "Study Plan", href: "/study-plan", icon: CalendarCheck },
    { label: "Resource Library", href: "/resources", icon: BookmarkSimple },
    { label: "Study Notes", href: "/notes", icon: NotePencil },
    { label: "Focus Timer", href: "/timer", icon: Clock },
    { label: "Notifications", href: "/settings/reminders", icon: BellSimple },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 pt-24 px-4 backdrop-blur-[2px]"
      onClick={() => setOpen(false)}
    >
      <div
        className="brutal-card-lg w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Command Palette" className="w-full">
          <div className="flex items-center border-b-2 border-ink-border px-4">
            <MagnifyingGlass className="mr-2.5 h-4 w-4 text-ink" weight="bold" />
            <Command.Input
              autoFocus
              placeholder="Jump to a workspace view..."
              className="w-full bg-transparent py-3.5 text-sm font-medium text-ink outline-none placeholder:text-muted"
            />
            <kbd className="kbd-key">Esc</kbd>
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            <Command.Empty className="py-6 text-center text-xs text-muted">
              No matching views found.
            </Command.Empty>
            <Command.Group heading="Workspace" className="px-2 py-1 text-[11px] font-bold uppercase text-muted">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <Command.Item
                    key={item.href}
                    value={item.label}
                    onSelect={() => go(item.href)}
                    className="mt-1 flex cursor-pointer items-center gap-2.5 rounded-lg border-2 border-transparent px-3 py-2 text-xs font-semibold text-ink aria-selected:border-ink-border aria-selected:bg-accent aria-selected:text-[#18181B]"
                  >
                    <Icon className="h-4 w-4" weight="bold" />
                    <span>{item.label}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
            <Command.Group heading="Theme" className="mt-2 px-2 py-1 text-[11px] font-bold uppercase text-muted">
              <Command.Item
                value="Toggle light dark theme"
                onSelect={() => {
                  toggleTheme();
                  setOpen(false);
                }}
                className="mt-1 flex cursor-pointer items-center gap-2.5 rounded-lg border-2 border-transparent px-3 py-2 text-xs font-semibold text-ink aria-selected:border-ink-border aria-selected:bg-pop-sky aria-selected:text-[#18181B]"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" weight="bold" />
                ) : (
                  <Moon className="h-4 w-4" weight="bold" />
                )}
                <span>Switch to {theme === "dark" ? "Cream Light" : "Dark"} mode</span>
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

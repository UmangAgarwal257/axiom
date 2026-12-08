"use client";

import { Moon, Sun } from "@phosphor-icons/react";
import { useTheme } from "@/components/providers/ThemeProvider";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      className={`btn-secondary inline-flex h-9 w-9 items-center justify-center ${className}`}
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4" weight="bold" />
      ) : (
        <Moon className="h-4 w-4" weight="bold" />
      )}
    </button>
  );
}

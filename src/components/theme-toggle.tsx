"use client";

import { useEffect, useState } from "react";
import { MoonStar, SunMedium } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme !== "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="inline-flex items-center gap-2 rounded-full border border-border bg-panel px-4 py-2 text-sm font-medium text-foreground shadow-[0_10px_30px_var(--shadow-color)] transition hover:border-accent/40 hover:text-accent"
      aria-label="Toggle theme"
    >
      {mounted ? (
        isDark ? <SunMedium className="h-4 w-4" /> : <MoonStar className="h-4 w-4" />
      ) : (
        <span className="h-4 w-4" />
      )}
      <span suppressHydrationWarning>{mounted ? (isDark ? "Modo claro" : "Modo oscuro") : "\u00A0"}</span>
    </button>
  );
}

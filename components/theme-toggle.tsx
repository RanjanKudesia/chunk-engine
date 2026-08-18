"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  // Avoid hydration mismatch: the resolved theme is unknown during SSR and the
  // first client render, so EVERY theme-dependent output (icon, aria-label,
  // click target) must stay neutral until mounted — otherwise server/client
  // markup diverges. See react.dev/link/hydration-mismatch.
  /* eslint-disable-next-line react-hooks/set-state-in-effect --
     the mounted-flag guard IS the
     documented fix for a hydration mismatch: it must run exactly once, after
     hydration, and there is nothing to derive it from during render. */
  React.useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={
        mounted
          ? isDark
            ? "Switch to light theme"
            : "Switch to dark theme"
          : "Toggle theme"
      }
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {mounted ? (
        isDark ? (
          <Sun className="size-4" />
        ) : (
          <Moon className="size-4" />
        )
      ) : (
        <span className="size-4" />
      )}
    </Button>
  );
}

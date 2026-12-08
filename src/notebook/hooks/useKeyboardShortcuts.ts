import { useEffect, useRef } from "react";
import { Platform } from "react-native";

export type ShortcutKey = "Space" | "Enter" | "1" | "2" | "3";
export const shortcutsAvailable = Platform.OS === "web";

// Study-card shortcuts for the desktop web app. Typing in a field, pressing
// a focused button (which the browser already activates) or holding a
// modifier never triggers a shortcut.
export function useKeyboardShortcuts(
  handlers: Partial<Record<ShortcutKey, () => void>>,
  enabled = true,
) {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    if (!shortcutsAvailable || !enabled) return;
    const listener = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest?.(
          'input, textarea, select, [contenteditable="true"], [role="dialog"]',
        )
      )
        return;
      const key: string =
        event.key === " "
          ? "Space"
          : event.key === "Enter"
            ? "Enter"
            : event.key;
      if (
        (key === "Space" || key === "Enter") &&
        target?.closest?.('[role="button"], button, a')
      )
        return;
      const run = latest.current[key as ShortcutKey];
      if (!run) return;
      event.preventDefault();
      run();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled]);
}

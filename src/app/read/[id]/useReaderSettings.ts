"use client";

import { useEffect, useState } from "react";

export type ReaderTheme = "auto" | "light" | "sepia" | "dark";
export type ReaderFont = "serif" | "sans";

export type ReaderLayout = "page" | "reflow";

export type ReaderSettings = { size: number; font: ReaderFont; theme: ReaderTheme; layout: ReaderLayout };

export const TEXT_SIZES = [16, 18, 20, 22, 25, 28];
// "page" shows each page exactly like the PDF; "reflow" shows its text as an easy-reading column.
const DEFAULTS: ReaderSettings = { size: 2, font: "serif", theme: "auto", layout: "page" };
const KEY = "accorder-reader-settings-v2";

// Reading preferences are remembered on this device.
export function useReaderSettings() {
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULTS);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount to avoid a hydration mismatch
      if (saved) setSettings({ ...DEFAULTS, ...saved });
    } catch {
      // Storage unavailable: keep defaults.
    }
  }, []);

  function update(patch: Partial<ReaderSettings>) {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Ignore: settings just won't be remembered.
      }
      return next;
    });
  }

  return [settings, update] as const;
}

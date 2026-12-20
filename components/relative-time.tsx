"use client";

import { useSyncExternalStore } from "react";

// Reloj compartido que avisa cada 30 s. En el servidor y durante la
// hidratación no hay "ahora": se pinta `fallback` (fecha absoluta) y el
// tiempo relativo aparece en el cliente, así no se congela en la caché.
const TICK_MS = 30_000;
let now = Date.now();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => now;
const getServerSnapshot = () => null;

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

function formatRelative(iso: string, current: number): string {
  const seconds = Math.round((new Date(iso).getTime() - current) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "hace <1 min";
  for (const [unit, size] of UNITS) {
    if (abs >= size) return rtf.format(Math.trunc(seconds / size), unit);
  }
  return rtf.format(0, "minute");
}

export function RelativeTime({
  iso,
  fallback,
}: {
  iso: string;
  fallback: string;
}) {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return (
    <time dateTime={iso} title={fallback}>
      {current === null ? fallback : formatRelative(iso, current)}
    </time>
  );
}

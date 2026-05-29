"use client";

import { useSyncExternalStore } from "react";

type FormattedDateTimeProps = {
  isoDate: string;
  className?: string;
  mode?: "time" | "datetime";
};

function formatDateTime(isoDate: string, mode: "time" | "datetime"): string {
  const date = new Date(isoDate);

  return mode === "time"
    ? date.toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : date.toLocaleString("ko-KR", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function subscribeToDateFormatting() {
  return () => {};
}

export function FormattedDateTime({
  isoDate,
  className,
  mode = "datetime",
}: FormattedDateTimeProps) {
  const label = useSyncExternalStore(
    subscribeToDateFormatting,
    () => formatDateTime(isoDate, mode),
    () => ""
  );

  return (
    <span className={className} suppressHydrationWarning>
      {label || "\u00a0"}
    </span>
  );
}

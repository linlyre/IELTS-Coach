"use client";

import { useEffect, useState } from "react";

import { formatBand } from "@/lib/format-band";
import { cn } from "@/lib/utils";

/**
 * 纸墨阻尼分数滚动递增组件：
 * - SSR 与首帧输出准确终值，避免 Hydration Mismatch；
 * - 客户端挂载后经由 requestAnimationFrame 从 from 顺滑递增至 value；
 * - 自动尊重 prefers-reduced-motion。
 */
export function AnimatedBand({
  className,
  durationMs = 700,
  from,
  value,
}: {
  className?: string;
  durationMs?: number;
  from?: number;
  value: number | string;
}) {
  const numericTarget = typeof value === "number" ? value : Number(value);
  const isValidNumber = Number.isFinite(numericTarget);
  const startValue = isValidNumber
    ? typeof from === "number" && Number.isFinite(from)
      ? from
      : Math.max(4.0, numericTarget - 1.0)
    : 0;
  const targetLabel = isValidNumber ? formatBand(numericTarget) : String(value);

  const [displayText, setDisplayText] = useState(targetLabel);

  useEffect(() => {
    if (!isValidNumber || startValue === numericTarget) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let startTime: number | null = null;

    function tick(now: number) {
      if (prefersReduced) {
        setDisplayText(formatBand(numericTarget));
        return;
      }

      if (startTime === null) {
        startTime = now;
      }

      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startValue + (numericTarget - startValue) * eased;

      setDisplayText(
        progress >= 1 ? formatBand(numericTarget) : current.toFixed(1),
      );

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [durationMs, isValidNumber, numericTarget, startValue]);

  return <span className={cn("band-num", className)}>{displayText}</span>;
}

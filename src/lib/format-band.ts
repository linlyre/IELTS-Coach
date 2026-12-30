export function formatBand(
  value: number | string | null | undefined,
  fallback = "-",
): string {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    return String(value);
  }

  return numeric.toFixed(1);
}

export function formatBandDelta(delta: number): string {
  if (!Number.isFinite(delta)) {
    return "0.0";
  }

  return delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1);
}

export const TARGET_BAND_OPTIONS = [5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5] as const;

export const CURRENT_LEVEL_OPTIONS = [
  "4.5",
  "5.0",
  "5.5",
  "6.0",
  "6.5",
  "7.0",
  "7.5",
  "不确定",
] as const;

export type TargetBandOption = (typeof TARGET_BAND_OPTIONS)[number];
export type CurrentLevelOption = (typeof CURRENT_LEVEL_OPTIONS)[number];

export function isValidTargetBandOption(value: number): value is TargetBandOption {
  return (TARGET_BAND_OPTIONS as readonly number[]).includes(value);
}

export function isValidCurrentLevelOption(value: string): value is CurrentLevelOption {
  return (CURRENT_LEVEL_OPTIONS as readonly string[]).includes(value);
}

export function formatBandValue(value: number | string | null | undefined) {
  if (typeof value === "number") {
    return value.toFixed(1);
  }

  return value ?? "7.0";
}

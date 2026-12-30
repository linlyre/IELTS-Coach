"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUserId } from "@/lib/auth";
import {
  ensureUserProfile,
  isValidCurrentLevelOption,
  isValidTargetBandOption,
} from "@/lib/profile";

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function normalizeNext(next: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/write";
  }

  return next;
}

function redirectOnboardingError(message: string, next: string): never {
  const params = new URLSearchParams({ message });
  if (next && next !== "/write") {
    params.set("next", next);
  }
  redirect(`/onboarding?${params.toString()}`);
}

export async function saveOnboarding(formData: FormData) {
  const userId = await requireUserId("/onboarding");
  const targetBand = Number(getString(formData, "targetBand"));
  const rawCurrentLevel = getString(formData, "currentLevel") || "不确定";
  const currentLevel = isValidCurrentLevelOption(rawCurrentLevel)
    ? rawCurrentLevel
    : "不确定";
  const examDate = getString(formData, "examDate") || null;
  const mainGoal = getString(formData, "mainGoal") || "提分";
  const next = normalizeNext(getString(formData, "next"));

  if (!isValidTargetBandOption(targetBand)) {
    redirectOnboardingError("请选择有效的目标分数。", next);
  }

  const error = await ensureUserProfile(userId, {
    targetBand,
    currentLevel,
    examDate,
    mainGoal,
    onboardingCompleted: true,
  });

  if (error) {
    redirectOnboardingError("保存失败，请稍后重试。", next);
  }

  revalidatePath("/", "layout");
  redirect(next);
}

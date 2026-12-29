"use client";

import { useEffect } from "react";

export const WRITE_DRAFT_STORAGE_KEY = "ielts-coach.write-draft.v1";

export function ClearWriteDraft() {
  useEffect(() => {
    try {
      window.localStorage.removeItem(WRITE_DRAFT_STORAGE_KEY);
    } catch {
      // 忽略受限浏览器存储异常
    }
  }, []);

  return null;
}

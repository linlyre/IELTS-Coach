"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

import { Button } from "@/components/ui/button";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "确认删除",
  cancelLabel = "取消",
  loading = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, onCancel, open]);

  if (!open) {
    return null;
  }

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#132018]/35 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!loading) {
          onCancel();
        }
      }}
      role="dialog"
    >
      <div
        className="animate-academic-enter w-full max-w-md rounded-2xl border border-[#E2E4DC] bg-white p-6 shadow-[0_24px_60px_rgba(18,61,36,0.18)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FDF1EF] text-[#B44335]">
              <AlertTriangle size={18} />
            </span>
            <h3 className="text-base font-semibold text-[#132018]">{title}</h3>
          </div>
          <button
            aria-label="关闭弹窗"
            className="rounded-full p-1 text-[#7E8881] transition hover:bg-[#EBECE6] hover:text-[#132018]"
            disabled={loading}
            onClick={onCancel}
            type="button"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mt-3 text-sm leading-6 text-[#5A665E]">{description}</p>

        {error ? (
          <p className="mt-3 rounded-xl border border-[#EFC6BF] bg-[#FDF1EF] px-3 py-2 text-xs text-[#B44335]">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <Button
            disabled={loading}
            onClick={onCancel}
            size="sm"
            type="button"
            variant="outline"
          >
            {cancelLabel}
          </Button>
          <Button
            className="bg-[#B44335] text-white hover:bg-[#96362A]"
            disabled={loading}
            onClick={onConfirm}
            size="sm"
            type="button"
          >
            {loading ? "正在删除..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

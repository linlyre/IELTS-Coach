"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const EssayRowDeleteContext = createContext<{
  markDeleting: (deleting: boolean) => void;
} | null>(null);

export function DeletableEssayRow({ children }: { children: ReactNode }) {
  const [isHidden, setIsHidden] = useState(false);

  if (isHidden) {
    return null;
  }

  return (
    <EssayRowDeleteContext.Provider value={{ markDeleting: setIsHidden }}>
      <tr className="border-t border-[#EBECE6] transition-opacity">
        {children}
      </tr>
    </EssayRowDeleteContext.Provider>
  );
}

export function DeleteEssayButton({ essayId }: { essayId: string }) {
  const router = useRouter();
  const rowContext = useContext(EssayRowDeleteContext);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    setError("");
    setIsDeleting(true);

    try {
      const response = await fetch(`/api/essays/${essayId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError("删除失败，请稍后重试。");
        return;
      }

      setIsDialogOpen(false);
      rowContext?.markDeleting(true);
      router.refresh();
    } catch {
      setError("网络异常，删除失败，请稍后重试。");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Button
        aria-label={isDeleting ? "正在删除" : "删除作文"}
        className="h-8 w-8 px-0"
        disabled={isDeleting}
        onClick={() => {
          setError("");
          setIsDialogOpen(true);
        }}
        size="sm"
        title={isDeleting ? "正在删除" : "删除作文"}
        type="button"
        variant="outline"
      >
        <Trash2 size={15} />
      </Button>

      <ConfirmDialog
        confirmLabel="确认删除"
        description="删除后，与这篇作文关联的教练报告、逐句标注、反思笔记和训练记录也会一并移除，且无法恢复。"
        error={error}
        loading={isDeleting}
        onCancel={() => setIsDialogOpen(false)}
        onConfirm={confirmDelete}
        open={isDialogOpen}
        title="删除这篇作文？"
      />
    </>
  );
}

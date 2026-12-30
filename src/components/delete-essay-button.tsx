"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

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
      <tr className="border-t border-[#E9EEE8] transition-opacity">
        {children}
      </tr>
    </EssayRowDeleteContext.Provider>
  );
}

export function DeleteEssayButton({ essayId }: { essayId: string }) {
  const router = useRouter();
  const rowContext = useContext(EssayRowDeleteContext);
  const [isDeleting, setIsDeleting] = useState(false);

  async function deleteEssay() {
    const confirmed = window.confirm("确定删除这篇作文及其关联报告和训练记录吗？");

    if (!confirmed) {
      return;
    }

    setIsDeleting(true);
    rowContext?.markDeleting(true);

    try {
      const response = await fetch(`/api/essays/${essayId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        rowContext?.markDeleting(false);
        window.alert("删除失败，请稍后重试。");
        return;
      }

      router.refresh();
    } catch {
      rowContext?.markDeleting(false);
      window.alert("网络异常，删除失败，请稍后重试。");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Button
      aria-label={isDeleting ? "正在删除" : "删除作文"}
      className="h-8 w-8 px-0"
      disabled={isDeleting}
      onClick={deleteEssay}
      size="sm"
      title={isDeleting ? "正在删除" : "删除作文"}
      type="button"
      variant="outline"
    >
      <Trash2 size={15} />
    </Button>
  );
}

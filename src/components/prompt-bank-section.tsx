"use client";

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  QUESTION_TYPE_TABS,
  TASK2_PROMPT_BANK,
  type PromptBankItem,
  type Task2QuestionType,
} from "@/lib/prompt-bank";

export function PromptBankSection({
  onSelectPrompt,
  title = "精选高频 Task 2 题库（五大题型一键填入）",
}: {
  onSelectPrompt: (item: PromptBankItem) => void;
  title?: string;
}) {
  const [activeType, setActiveType] = useState<"all" | Task2QuestionType>("all");

  const filteredPrompts = useMemo(() => {
    if (activeType === "all") {
      return TASK2_PROMPT_BANK;
    }

    return TASK2_PROMPT_BANK.filter((item) => item.questionType === activeType);
  }, [activeType]);

  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold text-[#102014]">{title}</h2>
        <span className="text-xs text-[#5F6B61]">
          共 {filteredPrompts.length} 道精选题目
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUESTION_TYPE_TABS.map((tab) => {
          const isActive = activeType === tab.value;
          return (
            <button
              className={
                isActive
                  ? "rounded-full bg-[#2F6B45] px-4 py-1.5 text-xs font-medium text-white transition"
                  : "rounded-full border border-[#DDE5DC] bg-white px-4 py-1.5 text-xs font-medium text-[#5F6B61] transition hover:border-[#2F6B45] hover:text-[#123D24]"
              }
              key={tab.value}
              onClick={() => setActiveType(tab.value)}
              type="button"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredPrompts.map((item) => (
          <button
            className="text-left transition hover:-translate-y-0.5"
            key={item.id}
            onClick={() => onSelectPrompt(item)}
            type="button"
          >
            <Card className="h-full border-[#DDE5DC] transition hover:border-[#2F6B45]">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="soft">{item.questionTypeLabel}</Badge>
                    <span className="text-xs font-medium text-[#2F6B45]">
                      点击填入 →
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#102014]">{item.title}</p>
                  <p className="line-clamp-3 text-sm leading-6 text-[#5F6B61]">
                    {item.prompt}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[#E9EEE8] pt-3">
                  <Badge variant="outline">{item.category}</Badge>
                </div>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>
    </section>
  );
}

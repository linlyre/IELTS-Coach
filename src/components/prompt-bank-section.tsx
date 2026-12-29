"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  QUESTION_TYPE_TABS,
  TASK2_PROMPT_BANK,
  type PromptBankItem,
  type Task2QuestionType,
} from "@/lib/prompt-bank";

const FEATURED_INDICES = [0, 3, 9];

export function PromptBankSection({
  onSelectPrompt,
  title = "精选高频 Task 2 题库",
}: {
  onSelectPrompt: (item: PromptBankItem) => void;
  title?: string;
}) {
  const [activeType, setActiveType] = useState<"all" | Task2QuestionType>("all");
  const [isExpanded, setIsExpanded] = useState(false);

  const visiblePrompts = useMemo(() => {
    if (activeType !== "all") {
      return TASK2_PROMPT_BANK.filter((item) => item.questionType === activeType);
    }

    if (isExpanded) {
      return TASK2_PROMPT_BANK;
    }

    return FEATURED_INDICES.map((idx) => TASK2_PROMPT_BANK[idx]).filter(Boolean);
  }, [activeType, isExpanded]);

  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-baseline gap-2">
          <h2 className="text-lg font-semibold text-[#102014]">{title}</h2>
          <span className="text-xs text-[#8A938B]">点击卡片一键填入</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUESTION_TYPE_TABS.map((tab) => {
            const isActive = activeType === tab.value;
            return (
              <button
                className={
                  isActive
                    ? "rounded-full bg-[#123D24] px-3 py-1 text-xs font-medium text-white transition"
                    : "rounded-full border border-[#DDE5DC] bg-white px-3 py-1 text-xs font-medium text-[#5F6B61] transition hover:border-[#2F6B45] hover:text-[#123D24]"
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
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {visiblePrompts.map((item) => (
          <button
            className="text-left transition hover:-translate-y-0.5"
            key={item.id}
            onClick={() => onSelectPrompt(item)}
            type="button"
          >
            <Card className="h-full border-[#DDE5DC] transition hover:border-[#2F6B45]">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="soft">{item.questionTypeLabel}</Badge>
                    <span className="text-xs font-medium text-[#2F6B45]">
                      填入 →
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#102014]">{item.title}</p>
                  <p className="line-clamp-2 text-xs leading-5 text-[#5F6B61]">
                    {item.prompt}
                  </p>
                </div>
                <Badge className="w-fit text-[10px]" variant="outline">
                  {item.category}
                </Badge>
              </CardContent>
            </Card>
          </button>
        ))}
      </div>

      {activeType === "all" ? (
        <div className="flex justify-center">
          <Button
            onClick={() => setIsExpanded((prev) => !prev)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {isExpanded ? (
              <>
                收起题库
                <ChevronUp size={15} />
              </>
            ) : (
              <>
                展开全部 {TASK2_PROMPT_BANK.length} 道五大题型真题
                <ChevronDown size={15} />
              </>
            )}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusMessage } from "@/components/status-message";
import { Textarea } from "@/components/ui/textarea";

export function ReflectionNoteCard({
  demoPreviewMode = false,
  disabled,
  initialNote,
  onSaved,
  questions,
  reflectionId,
}: {
  demoPreviewMode?: boolean;
  disabled: boolean;
  initialNote: string;
  onSaved?: (completed: boolean) => void;
  questions: string[];
  reflectionId: string | null;
}) {
  const [note, setNote] = useState(initialNote);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  async function saveReflection() {
    if (demoPreviewMode) {
      if (!note.trim()) {
        setMessageType("error");
        setMessage("请先写下 1–2 句反思再体验保存。");
        return;
      }
      setIsSaving(true);
      setMessage("");
      window.setTimeout(() => {
        setMessageType("success");
        setMessage("已记录（示例体验态，不写入云端）；登录或免注册诊断后可永久保存并注入教练记忆。");
        setIsSaving(false);
        onSaved?.(true);
      }, 280);
      return;
    }

    if (!reflectionId) {
      return;
    }

    setIsSaving(true);
    setMessage("");

    try {
      const response = await fetch(`/api/reflections/${reflectionId}`, {
        body: JSON.stringify({ note }),
        headers: {
          "Content-Type": "application/json",
        },
        method: "PATCH",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setMessageType("error");
        setMessage(payload.error ?? "反思保存失败，请稍后重试。");
        return;
      }

      setMessageType("success");
      setMessage("反思已保存。");
      onSaved?.(note.trim().length > 0);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card id="reflection-section">
      <CardHeader>
        <CardTitle>反思</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {questions.map((question, index) => (
          <div className="flex gap-3" key={question}>
            <Badge>{index + 1}</Badge>
            <p className="text-sm leading-6 text-[#5F6B61]">{question}</p>
          </div>
        ))}
        <Textarea
          disabled={(!demoPreviewMode && disabled) || isSaving}
          onChange={(event) => setNote(event.target.value)}
          placeholder={
            demoPreviewMode
              ? "示例体验态：试着写下本篇最想先改进的一点..."
              : disabled
                ? "当前报告暂不支持保存个人反思。"
                : "在此输入你的反思笔记..."
          }
          rows={4}
          value={note}
        />
        <Button
          disabled={(!demoPreviewMode && (disabled || !reflectionId)) || isSaving}
          onClick={saveReflection}
          type="button"
          variant={demoPreviewMode ? "soft" : "default"}
        >
          {isSaving ? "保存中..." : demoPreviewMode ? "体验保存反思" : "保存反思"}
        </Button>
        <StatusMessage message={message} type={messageType} />
      </CardContent>
    </Card>
  );
}

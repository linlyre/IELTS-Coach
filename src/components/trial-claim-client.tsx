"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TRIAL_STORAGE_KEY } from "@/lib/trial-types";

export function TrialClaimClient() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function claimReport() {
      let raw: string | null = null;
      try {
        raw = window.localStorage.getItem(TRIAL_STORAGE_KEY);
      } catch {
        raw = null;
      }

      if (!raw) {
        router.replace("/write");
        return;
      }

      try {
        const response = await fetch("/api/trial/claim", {
          body: raw,
          headers: {
            "Content-Type": "application/json",
          },
          method: "POST",
        });

        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          reportId?: string;
        };

        if (!active) {
          return;
        }

        if (!response.ok || !payload.reportId) {
          setError(payload.error ?? "导入试用报告失败，你可以直接开始新的训练。");
          return;
        }

        window.localStorage.removeItem(TRIAL_STORAGE_KEY);
        router.replace(`/report/${payload.reportId}`);
      } catch {
        if (active) {
          setError("网络波动，无法自动导入试用报告。");
        }
      }
    }

    claimReport();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <CardTitle>{error ? "报告导入遇到问题" : "正在保存你的体验报告..."}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <>
            <p className="text-sm leading-6 text-[#5F6B61]">{error}</p>
            <div className="flex gap-3">
              <Link href="/trial/report">
                <Button variant="outline">回到体验报告</Button>
              </Link>
              <Link href="/write">
                <Button>进入写作工作台</Button>
              </Link>
            </div>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm text-[#5F6B61]">
            <Loader2 className="animate-spin text-[#2F6B45]" size={16} />
            正在将免注册体验报告无损导入你的个人档案，请稍候...
          </p>
        )}
      </CardContent>
    </Card>
  );
}

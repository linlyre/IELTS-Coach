"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, GraduationCap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function SiteHeader({
  initialIsAuthed = false,
  latestReportHref = "/report/demo",
}: {
  initialIsAuthed?: boolean;
  latestReportHref?: string;
}) {
  const pathname = usePathname();
  const [authOverride, setAuthOverride] = useState<boolean | null>(null);
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);
  const isAuthed = authOverride ?? initialIsAuthed;
  const isTransitioning =
    pendingNav !== null && pendingNav.fromPathname === pathname;

  function markPending(href: string) {
    if (href === pathname) {
      return;
    }
    setPendingNav({ href, fromPathname: pathname });
  }

  useEffect(() => {
    const supabase = createClient();

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthOverride(Boolean(session?.user));
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  const navItems = [
    { href: "/essays", label: "作文档案" },
    { href: latestReportHref, label: "教练报告" },
    { href: "/notebook", label: "句型错题本" },
    { href: "/dashboard", label: "成长看板" },
  ];

  return (
    <header className="relative flex flex-col gap-5 border-b border-[#E9EEE8] px-6 py-5 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14">
      {isTransitioning ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-[#2F6B45]"
        />
      ) : null}
      <Link
        className="flex items-center gap-3"
        href="/"
        onClick={() => markPending("/")}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DDE5DC] bg-[#E8F1E7] text-[#123D24]">
          <BookOpen size={24} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[#123D24]">雅思写作提分教练</p>
          <p className="text-xs text-[#8A938B]">IELTS Writing Growth Coach</p>
        </div>
      </Link>

      <nav className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#102014] sm:gap-5">
        {navItems.map((item) => {
          const active =
            pathname === item.href ||
            (item.href.startsWith("/report") && pathname.startsWith("/report"));
          const isPending = isTransitioning && pendingNav?.href === item.href;

          return (
            <Link
              className={cn(
                "rounded-full px-4 py-2 transition hover:bg-[#E8F1E7]",
                active && "bg-[#E8F1E7] text-[#123D24]",
                isPending && "animate-pulse bg-[#E8F1E7] text-[#123D24]",
              )}
              href={item.href}
              key={item.label}
              onClick={() => markPending(item.href)}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3">
        {isAuthed ? (
          <>
            <Link href="/settings" onClick={() => markPending("/settings")}>
              <Button size="sm" variant="ghost">
                设置
              </Button>
            </Link>
            <form action="/auth/logout" method="post">
              <Button size="sm" type="submit" variant="ghost">
                退出
              </Button>
            </form>
          </>
        ) : (
          <Link href="/auth/login" onClick={() => markPending("/auth/login")}>
            <Button size="sm" variant="ghost">
              登录
            </Button>
          </Link>
        )}
        <Link href="/write" onClick={() => markPending("/write")}>
          <Button size="sm">
            <GraduationCap size={16} />
            开始练习
          </Button>
        </Link>
      </div>
    </header>
  );
}

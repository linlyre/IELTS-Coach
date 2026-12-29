import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { getUserProfile } from "@/lib/auth";
import { ensureUserProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

function normalizeNext(next: string | null) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/write";
  }

  return next;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = normalizeNext(searchParams.get("next"));
  const redirectTo = request.nextUrl.clone();
  redirectTo.search = "";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (!error && data.user) {
      const profile = await getUserProfile(data.user.id);
      if (!profile) {
        await ensureUserProfile(data.user.id);
      }
      if (profile?.onboarding_completed) {
        redirectTo.pathname = next;
      } else {
        redirectTo.pathname = "/onboarding";
        redirectTo.searchParams.set("next", next);
      }
      return NextResponse.redirect(redirectTo);
    }
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const { data } = await supabase.auth.getClaims();
      if (data?.claims?.sub) {
        const userId = data.claims.sub;
        const profile = await getUserProfile(userId);
        if (!profile) {
          await ensureUserProfile(userId);
        }
        if (profile?.onboarding_completed) {
          redirectTo.pathname = next;
        } else {
          redirectTo.pathname = "/onboarding";
          redirectTo.searchParams.set("next", next);
        }
        return NextResponse.redirect(redirectTo);
      }
    }
  }

  redirectTo.pathname = "/auth/login";
  redirectTo.searchParams.set("message", "邮箱确认失败，请重新登录或再次注册。");
  if (next !== "/write") {
    redirectTo.searchParams.set("next", next);
  }
  return NextResponse.redirect(redirectTo);
}

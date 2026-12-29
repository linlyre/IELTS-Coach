import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabasePublishableKey, getSupabaseUrl } from "@/lib/supabase/env";

/**
 * 为 Next.js after() 等脱离请求 cookies 上下文的异步任务创建带用户 JWT 的 Supabase 客户端。
 * 依然受 Supabase RLS (FORCE ROW LEVEL SECURITY) 完整保护。
 */
export function createAuthenticatedBackgroundClient(accessToken: string) {
  return createClient(getSupabaseUrl(), getSupabasePublishableKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

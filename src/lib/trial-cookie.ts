import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const TRIAL_COOKIE_NAME = "ielts_trial_used";

const TRIAL_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const TRIAL_CLAIM_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type TrialClaimBinding = {
  prompt: string;
  essayText: string;
  targetBand: number;
  diagnosticBand: number;
  criteria: {
    task_response: { score: number };
    coherence_cohesion: { score: number };
    lexical_resource: { score: number };
    grammar_range_accuracy: { score: number };
  };
};

function getBaseSecret() {
  return (
    process.env.TRIAL_COOKIE_SECRET?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    "ielts-coach-trial-dev-secret"
  );
}

/**
 * 域分离派生密钥，确保 Cookie 签名、IP 哈希与 Claim 凭证互不复用同一裸密钥。
 */
function deriveHmacKey(purpose: "cookie" | "ip" | "claim"): Buffer {
  return createHmac("sha256", getBaseSecret())
    .update(`ielts-coach:${purpose}`)
    .digest();
}

export function signTrialCookieValue(usedAtIso = new Date().toISOString()): string {
  const payload = Buffer.from(usedAtIso, "utf8").toString("base64url");
  const signature = createHmac("sha256", deriveHmacKey("cookie"))
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyTrialCookieValue(rawValue?: string | null): boolean {
  if (!rawValue || typeof rawValue !== "string") {
    return false;
  }

  const parts = rawValue.split(".");
  if (parts.length !== 2) {
    return false;
  }

  const [payload, signature] = parts;
  if (!payload || !signature) {
    return false;
  }

  const expected = createHmac("sha256", deriveHmacKey("cookie"))
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);

  if (sigBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(sigBuf, expectedBuf);
}

export function createTrialUsedCookieConfig(value: string) {
  return {
    httpOnly: true,
    maxAge: TRIAL_COOKIE_MAX_AGE_SECONDS,
    name: TRIAL_COOKIE_NAME,
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    value,
  };
}

/**
 * 优先读取 Vercel 注入的不可伪造边缘 IP 头 x-vercel-forwarded-for。
 */
export function hashClientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const rawIp = vercelIp || realIp || forwardedIp || "unknown-client";

  return createHmac("sha256", deriveHmacKey("ip"))
    .update(rawIp)
    .digest("hex");
}

function buildClaimDigest(binding: TrialClaimBinding, exp: number): string {
  const canonical = JSON.stringify({
    criteria: {
      coherence_cohesion: binding.criteria.coherence_cohesion.score,
      grammar_range_accuracy: binding.criteria.grammar_range_accuracy.score,
      lexical_resource: binding.criteria.lexical_resource.score,
      task_response: binding.criteria.task_response.score,
    },
    diagnosticBand: binding.diagnosticBand,
    essayText: binding.essayText.trim(),
    exp,
    prompt: binding.prompt.trim(),
    targetBand: binding.targetBand,
  });

  return createHash("sha256").update(canonical).digest("base64url");
}

export function signTrialClaimToken(
  binding: TrialClaimBinding,
  nowMs = Date.now(),
): string {
  const exp = nowMs + TRIAL_CLAIM_MAX_AGE_MS;
  const body = Buffer.from(
    JSON.stringify({
      digest: buildClaimDigest(binding, exp),
      exp,
    }),
    "utf8",
  ).toString("base64url");

  const signature = createHmac("sha256", deriveHmacKey("claim"))
    .update(body)
    .digest("base64url");

  return `${body}.${signature}`;
}

export function verifyTrialClaimToken(
  token: string | null | undefined,
  binding: TrialClaimBinding,
  nowMs = Date.now(),
): boolean {
  if (!token || typeof token !== "string") {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }

  const [body, signature] = parts;
  if (!body || !signature) {
    return false;
  }

  const expectedSig = createHmac("sha256", deriveHmacKey("claim"))
    .update(body)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expectedSigBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expectedSigBuf.length || !timingSafeEqual(sigBuf, expectedSigBuf)) {
    return false;
  }

  let parsed: { digest?: unknown; exp?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as {
      digest?: unknown;
      exp?: unknown;
    };
  } catch {
    return false;
  }

  if (
    typeof parsed.exp !== "number" ||
    !Number.isFinite(parsed.exp) ||
    parsed.exp < nowMs ||
    typeof parsed.digest !== "string"
  ) {
    return false;
  }

  const expectedDigest = buildClaimDigest(binding, parsed.exp);
  const digestBuf = Buffer.from(parsed.digest);
  const expectedDigestBuf = Buffer.from(expectedDigest);

  if (digestBuf.length !== expectedDigestBuf.length) {
    return false;
  }

  return timingSafeEqual(digestBuf, expectedDigestBuf);
}

export function getTrialClaimIdempotencyKey(token: string): string {
  const hash = createHash("sha256").update(token).digest("hex").slice(0, 32);
  return `trial-claim:${hash}`;
}

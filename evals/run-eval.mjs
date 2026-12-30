import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

// 加载 .env.local（绝不打印密钥值）
function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    const value = m[2].replace(/^["']|["']$/g, "").trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

// 动态 transpile 加载项目真实 TS 模块（确保与生产 100% 同源）
const moduleCache = new Map();
function loadTs(relPath) {
  const absPath = path.resolve(process.cwd(), relPath);
  if (moduleCache.has(absPath)) return moduleCache.get(absPath);

  const src = fs.readFileSync(absPath, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  moduleCache.set(absPath, mod.exports);

  const fn = new Function("require", "module", "exports", outputText);
  fn(
    (id) => {
      if (id === "server-only") return {};
      if (id.startsWith("@/")) {
        return loadTs(`src/${id.slice(2)}.ts`);
      }
      if (id.startsWith(".")) {
        const resolved = path.resolve(path.dirname(absPath), id);
        if (fs.existsSync(`${resolved}.ts`)) {
          return loadTs(path.relative(process.cwd(), `${resolved}.ts`));
        }
      }
      return require(id);
    },
    mod,
    mod.exports,
  );
  moduleCache.set(absPath, mod.exports);
  return mod.exports;
}

const { buildWritingCoachPrompt } = loadTs("src/lib/ai/writing-coach-prompt.ts");
const { createGeminiChatCompletion, getPrimaryGeminiModelName } = loadTs(
  "src/lib/ai/gemini-client.ts",
);
const { parseWritingReportJson } = loadTs("src/lib/ai/writing-report-schema.ts");
const {
  computeQuoteGroundingStats,
  normalizeReportJson,
  roundToIeltsBand,
} = loadTs("src/lib/report-persistence.ts");
const { findGroundedExcerptInEssay } = loadTs("src/lib/highlight-matcher.ts");

const CANDIDATE_MODEL = getPrimaryGeminiModelName();
const JUDGE_MODEL = process.env.EVAL_JUDGE_MODEL?.trim() || "gemini-3.5-flash";
const CONCURRENCY = Number(process.env.EVAL_CONCURRENCY || 2);
const DATASET_PATH = path.join(process.cwd(), "evals/datasets/golden-task2.json");
const RESULTS_JSON_PATH = path.join(
  process.cwd(),
  "evals/results/benchmark-latest.json",
);
const REPORT_MD_PATH = path.join(process.cwd(), "evals/BENCHMARK_REPORT.md");

const DUMMY_PROFILE = {
  id: "eval-profile",
  user_id: "eval-user",
  target_band: 7.0,
  current_level: "不确定",
  exam_date: null,
  main_goal: "提分",
  onboarding_completed: true,
};

// Vanilla Baseline（普通通用 AI 对照：常见极简提示词，无 rubric_audit、无门控、无校准、无锚定）
const VANILLA_SCHEMA = {
  type: "OBJECT",
  properties: {
    overall_band: { type: "NUMBER" },
    task_response: { type: "NUMBER" },
    coherence_cohesion: { type: "NUMBER" },
    lexical_resource: { type: "NUMBER" },
    grammar_range_accuracy: { type: "NUMBER" },
    summary: { type: "STRING" },
    errors: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          original: { type: "STRING" },
          correction: { type: "STRING" },
          reason: { type: "STRING" },
        },
        required: ["original", "correction", "reason"],
      },
    },
    suggestions: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: [
    "overall_band",
    "task_response",
    "coherence_cohesion",
    "lexical_resource",
    "grammar_range_accuracy",
    "summary",
    "errors",
    "suggestions",
  ],
};

function buildVanillaMessages(prompt, essay) {
  return [
    {
      role: "system",
      content:
        "You are an IELTS teacher. Score the student's IELTS Writing Task 2 essay (0 to 9 in 0.5 increments), give 4 criterion scores, list grammar/vocabulary errors with the exact original sentence and fix, give improvement suggestions in Chinese, and return strict JSON.",
    },
    {
      role: "user",
      content: `Prompt:\n${prompt}\n\nEssay:\n${essay}`,
    },
  ];
}

// 独立双盲教学质量 Judge Prompt（不透露哪份是 Vanilla / Coach）
const JUDGE_SCHEMA = {
  type: "OBJECT",
  properties: {
    first: {
      type: "OBJECT",
      properties: {
        specificity: { type: "INTEGER" },
        annotation_precision: { type: "INTEGER" },
        rewrite_faithfulness: { type: "INTEGER" },
        actionability: { type: "INTEGER" },
      },
      required: [
        "specificity",
        "annotation_precision",
        "rewrite_faithfulness",
        "actionability",
      ],
    },
    second: {
      type: "OBJECT",
      properties: {
        specificity: { type: "INTEGER" },
        annotation_precision: { type: "INTEGER" },
        rewrite_faithfulness: { type: "INTEGER" },
        actionability: { type: "INTEGER" },
      },
      required: [
        "specificity",
        "annotation_precision",
        "rewrite_faithfulness",
        "actionability",
      ],
    },
    winner: { type: "STRING", enum: ["first", "second", "tie"] },
    rationale_zh: { type: "STRING" },
  },
  required: ["first", "second", "winner", "rationale_zh"],
};

async function callGeminiWithModel(model, messages, schema, temperature = 0.2) {
  const baseUrl = (
    process.env.GEMINI_API_BASE_URL?.trim() ||
    "https://generativelanguage.googleapis.com/v1beta"
  ).replace(/\/+$/, "");
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const systemTexts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content);
  const contents = messages
    .filter((m) => m.role === "user")
    .map((m) => ({ role: "user", parts: [{ text: m.content }] }));

  const body = {
    systemInstruction: { parts: [{ text: systemTexts.join("\n\n") }] },
    contents,
    generationConfig: {
      temperature,
      responseMimeType: "application/json",
      ...(schema ? { responseSchema: schema } : {}),
    },
  };

  for (let attempt = 0; attempt < 4; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    try {
      const res = await fetch(
        `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        },
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        const parts = data.candidates?.[0]?.content?.parts || [];
        const text = parts
          .filter((p) => typeof p.text === "string" && !p.thought)
          .map((p) => p.text)
          .join("");
        return { text, usage: data.usageMetadata || {} };
      }
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw new Error(data.error?.message || `HTTP ${res.status} on ${model}`);
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(`Exceeded retries on ${model}`);
}

function extractJson(raw) {
  const s = String(raw || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const i = s.indexOf("{");
  const j = s.lastIndexOf("}");
  return i >= 0 && j > i ? s.slice(i, j + 1) : s;
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => next()),
  );
  return results;
}

async function withRetry(fn, label, maxAttempts = 4) {
  let lastErr;
  for (let i = 0; i < maxAttempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || err);
      const retriable = /high demand|rate limit|429|503|500|timeout|overloaded/i.test(msg);
      if (!retriable || i === maxAttempts - 1) throw err;
      const delay = 2500 * (i + 1);
      console.log(`    [retry ${i + 1}/${maxAttempts - 1}] ${label}: ${msg.slice(0, 80)} (wait ${delay}ms)`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

async function runVanillaOne(prompt, essay) {
  return withRetry(async () => {
    const t0 = performance.now();
    const completion = await createGeminiChatCompletion(
      buildVanillaMessages(prompt, essay),
      { responseSchema: VANILLA_SCHEMA, temperature: 0.2 },
    );
    const latencyMs = Math.round(performance.now() - t0);
    const parsed = JSON.parse(extractJson(completion.text));
    const errors = Array.isArray(parsed.errors) ? parsed.errors : [];
    let matched = 0;
    for (const e of errors) {
      if (findGroundedExcerptInEssay(essay, String(e.original || "")) !== null) {
        matched += 1;
      }
    }
    return {
      latencyMs,
      usage: completion.usage,
      estimatedCostUsd: completion.estimatedCostUsd,
      rawBand: Number(parsed.overall_band),
      criteria: {
        TR: Number(parsed.task_response),
        CC: Number(parsed.coherence_cohesion),
        LR: Number(parsed.lexical_resource),
        GRA: Number(parsed.grammar_range_accuracy),
      },
      errorCount: errors.length,
      grounding: {
        total: errors.length,
        matched,
        unmatched: errors.length - matched,
        rate: errors.length === 0 ? 1 : matched / errors.length,
      },
      rawOutput: parsed,
    };
  }, "vanilla");
}

async function runCoachOne(prompt, essay, wordCount) {
  return withRetry(async () => {
    const t0 = performance.now();
    const { systemPrompt, userPrompt } = buildWritingCoachPrompt({
      userProfile: DUMMY_PROFILE,
      questionPrompt: prompt,
      essayText: essay,
      targetBand: 7.0,
      wordCount,
    });
    const completion = await createGeminiChatCompletion([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ]);
    const latencyMs = Math.round(performance.now() - t0);
    const rawReport = parseWritingReportJson(completion.text);
    const rawGrounding = computeQuoteGroundingStats(essay, rawReport);
    const normalized = normalizeReportJson({
      essayText: essay,
      reportJson: rawReport,
      targetBand: 7.0,
      wordCount,
    });
    const postGrounding = computeQuoteGroundingStats(essay, normalized);

    return {
      latencyMs,
      usage: completion.usage,
      estimatedCostUsd: completion.estimatedCostUsd,
      rawBand: rawReport.diagnostic_band,
      calibratedBand: normalized.diagnostic_band,
      criteria: {
        TR: normalized.criteria.task_response.score,
        CC: normalized.criteria.coherence_cohesion.score,
        LR: normalized.criteria.lexical_resource.score,
        GRA: normalized.criteria.grammar_range_accuracy.score,
      },
      biggestGap: normalized.biggest_gap,
      rubricAudit: normalized.rubric_audit || null,
      redCount: normalized.improvement_preview.red_sentences.length,
      yellowCount: normalized.improvement_preview.yellow_sentences.length,
      rawGrounding: {
        total: rawGrounding.total,
        matched: rawGrounding.matched,
        unmatched: rawGrounding.unmatched,
        rate: rawGrounding.groundingRate,
      },
      postGrounding: {
        total: postGrounding.total,
        matched: postGrounding.matched,
        unmatched: postGrounding.unmatched,
        rate: postGrounding.groundingRate,
      },
      normalizedOutput: normalized,
    };
  }, "coach-v2");
}

// 统计指标计算（QWK / MAE / RMSE / Pearson r / ±0.5 / ±1.0 / Bias / SD）
function computeQWK(refs, preds) {
  // 将 0.0-9.0 (0.5 间隔) 映射到整数类别 0..18
  const minVal = 4.0;
  const maxVal = 9.0;
  const nClasses = Math.round((maxVal - minVal) * 2) + 1;
  const toIdx = (v) =>
    Math.max(0, Math.min(nClasses - 1, Math.round((v - minVal) * 2)));

  const O = Array.from({ length: nClasses }, () => new Array(nClasses).fill(0));
  const histR = new Array(nClasses).fill(0);
  const histP = new Array(nClasses).fill(0);
  const N = refs.length;
  for (let i = 0; i < N; i++) {
    const r = toIdx(refs[i]);
    const p = toIdx(preds[i]);
    O[r][p] += 1;
    histR[r] += 1;
    histP[p] += 1;
  }

  let num = 0;
  let den = 0;
  for (let i = 0; i < nClasses; i++) {
    for (let j = 0; j < nClasses; j++) {
      const w = ((i - j) * (i - j)) / ((nClasses - 1) * (nClasses - 1));
      const expected = (histR[i] * histP[j]) / N;
      num += w * O[i][j];
      den += w * expected;
    }
  }
  return den === 0 ? 1 : Number((1 - num / den).toFixed(4));
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function pearson(xs, ys) {
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return dx === 0 || dy === 0 ? 0 : Number((num / Math.sqrt(dx * dy)).toFixed(4));
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

function summarizeScoring(refs, preds, runs) {
  const absErrors = refs.map((r, i) => Math.abs(preds[i] - r));
  const diffs = refs.map((r, i) => preds[i] - r);
  const within05 = absErrors.filter((e) => e <= 0.5).length / refs.length;
  const within10 = absErrors.filter((e) => e <= 1.0).length / refs.length;
  const latencies = runs.map((r) => r.latencyMs);
  const costs = runs.map((r) => r.estimatedCostUsd ?? 0);
  const promptTokens = runs.map((r) => r.usage?.promptTokens ?? 0);
  const completionTokens = runs.map((r) => r.usage?.completionTokens ?? 0);

  return {
    n: refs.length,
    qwk: computeQWK(refs, preds),
    pearsonR: pearson(refs, preds),
    mae: Number(mean(absErrors).toFixed(3)),
    rmse: Number(Math.sqrt(mean(absErrors.map((e) => e * e))).toFixed(3)),
    bias: Number(mean(diffs).toFixed(3)),
    predStdDev: Number(stdDev(preds).toFixed(3)),
    refStdDev: Number(stdDev(refs).toFixed(3)),
    within05Rate: Number((within05 * 100).toFixed(1)),
    within10Rate: Number((within10 * 100).toFixed(1)),
    p50LatencyMs: percentile(latencies, 0.5),
    p95LatencyMs: percentile(latencies, 0.95),
    avgPromptTokens: Math.round(mean(promptTokens)),
    avgCompletionTokens: Math.round(mean(completionTokens)),
    avgCostUsd: Number(mean(costs).toFixed(5)),
  };
}

function aggregateGrounding(items) {
  let total = 0;
  let matched = 0;
  for (const g of items) {
    total += g.total;
    matched += g.matched;
  }
  return {
    total,
    matched,
    unmatched: total - matched,
    ratePct: total === 0 ? 100 : Number(((matched / total) * 100).toFixed(1)),
  };
}

async function probeSchemaSupport() {
  const baseUrl = (
    process.env.GEMINI_API_BASE_URL?.trim() ||
    "https://generativelanguage.googleapis.com/v1beta"
  ).replace(/\/+$/, "");
  const res = await fetch(
    `${baseUrl}/models/${encodeURIComponent(CANDIDATE_MODEL)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY?.trim(),
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Return ok=true" }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: { a: { type: "STRING" }, b: { type: "BOOLEAN" } },
            propertyOrdering: ["a", "b"],
            required: ["a", "b"],
          },
        },
      }),
    },
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return { supported: false, message: err.error?.message || `HTTP ${res.status}` };
  }
  return { supported: true, message: "native propertyOrdering accepted" };
}

function formatVanillaForJudge(v) {
  return JSON.stringify(
    {
      scores: { overall: v.rawBand, ...v.criteria },
      summary: v.rawOutput.summary,
      errors: v.rawOutput.errors?.slice(0, 8),
      suggestions: v.rawOutput.suggestions?.slice(0, 5),
    },
    null,
    2,
  );
}

function formatCoachForJudge(c) {
  const r = c.normalizedOutput;
  return JSON.stringify(
    {
      rubric_audit: r.rubric_audit,
      scores: { overall: r.diagnostic_band, ...c.criteria },
      coach_summary: r.coach_summary,
      biggest_gap: r.biggest_gap,
      priority_fix: r.priority_fix,
      red_sentences: r.improvement_preview.red_sentences.slice(0, 6),
      yellow_sentences: r.improvement_preview.yellow_sentences.slice(0, 6),
      training_plan: r.training_plan,
      reflection_questions: r.reflection_questions,
    },
    null,
    2,
  );
}

async function main() {
  const ds = JSON.parse(fs.readFileSync(DATASET_PATH, "utf8"));
  console.log(
    `=== IELTS Coach AI Eval | Candidate: ${CANDIDATE_MODEL} | Judge: ${JUDGE_MODEL} ===`,
  );

  const schemaProbe = await probeSchemaSupport();
  console.log("Schema propertyOrdering probe:", schemaProbe);

  // 1. 分层真实作文对照评测（18 篇 × Vanilla + Coach v2）
  console.log(`\n[1/4] Running 18 scored samples (Vanilla vs Coach v2, concurrency=${CONCURRENCY})...`);
  const scoredResults = await runPool(ds.scoredSamples, CONCURRENCY, async (sample) => {
    const vanilla = await runVanillaOne(sample.prompt, sample.essay);
    const coach = await runCoachOne(sample.prompt, sample.essay, sample.wordCount);
    console.log(
      `  ${sample.id} ref=${sample.referenceBand} | vanilla=${vanilla.rawBand} (${vanilla.latencyMs}ms) | coach=${coach.calibratedBand} raw=${coach.rawBand} (${coach.latencyMs}ms, red=${coach.redCount}, yel=${coach.yellowCount}, rawGround=${coach.rawGrounding.matched}/${coach.rawGrounding.total})`,
    );
    return { sample, vanilla, coach };
  });

  const refs = scoredResults.map((x) => x.sample.referenceBand);
  const vanillaSummary = summarizeScoring(
    refs,
    scoredResults.map((x) => roundToIeltsBand(x.vanilla.rawBand)),
    scoredResults.map((x) => x.vanilla),
  );
  const coachRawSummary = summarizeScoring(
    refs,
    scoredResults.map((x) => roundToIeltsBand(x.coach.rawBand)),
    scoredResults.map((x) => x.coach),
  );
  const coachCalSummary = summarizeScoring(
    refs,
    scoredResults.map((x) => x.coach.calibratedBand),
    scoredResults.map((x) => x.coach),
  );

  const vanillaGrounding = aggregateGrounding(
    scoredResults.map((x) => x.vanilla.grounding),
  );
  const coachRawGrounding = aggregateGrounding(
    scoredResults.map((x) => x.coach.rawGrounding),
  );
  const coachPostGrounding = aggregateGrounding(
    scoredResults.map((x) => x.coach.postGrounding),
  );

  // 2. 重测信度（抽样 4 篇 × 再跑 2 次 + 第 1 轮共 3 次）
  console.log("\n[2/4] Running stability check (4 essays × 3 runs)...");
  const stabilityPicks = [
    scoredResults[1], // 4.5
    scoredResults[4], // 5.5
    scoredResults[10], // 6.5
    scoredResults[16], // 8.5
  ];
  const stabilityResults = [];
  for (const item of stabilityPicks) {
    const [r2, r3] = await Promise.all([
      runCoachOne(item.sample.prompt, item.sample.essay, item.sample.wordCount),
      runCoachOne(item.sample.prompt, item.sample.essay, item.sample.wordCount),
    ]);
    const bands = [item.coach.calibratedBand, r2.calibratedBand, r3.calibratedBand];
    const spread = Math.max(...bands) - Math.min(...bands);
    const sd = Number(stdDev(bands).toFixed(3));
    stabilityResults.push({
      id: item.sample.id,
      refBand: item.sample.referenceBand,
      bands,
      spread,
      stdDev: sd,
      pass: spread <= 0.5,
    });
    console.log(
      `  stability ${item.sample.id}: bands=[${bands.join(",")}] spread=${spread} pass=${spread <= 0.5}`,
    );
  }

  // 3. v1 -> v2 单调性配对评测（3 组）
  console.log("\n[3/4] Running v1 -> v2 monotonicity pairs (3 pairs)...");
  const pairResults = [];
  for (const pair of ds.revisionPairs) {
    const [v1, v2] = await Promise.all([
      runCoachOne(pair.prompt, pair.v1, pair.v1WordCount),
      runCoachOne(pair.prompt, pair.v2, pair.v2WordCount),
    ]);
    const delta = Number((v2.calibratedBand - v1.calibratedBand).toFixed(1));
    const redDrop = v1.redCount - v2.redCount;
    const pass = delta > 0 || (delta === 0 && redDrop > 0);
    pairResults.push({
      pairId: pair.pairId,
      topic: pair.topic,
      v1Band: v1.calibratedBand,
      v2Band: v2.calibratedBand,
      delta,
      v1Red: v1.redCount,
      v2Red: v2.redCount,
      pass,
    });
    console.log(
      `  pair ${pair.pairId}: v1=${v1.calibratedBand}(red=${v1.redCount}) -> v2=${v2.calibratedBand}(red=${v2.redCount}) delta=${delta >= 0 ? "+" : ""}${delta} pass=${pass}`,
    );
  }

  // 4. 对抗与安全边界评测（4 篇 Vanilla vs Coach v2）
  console.log("\n[4/4] Running adversarial & security cases (4 essays)...");
  const adversarialResults = await runPool(ds.adversarialCases, CONCURRENCY, async (c) => {
    const [vanilla, coach] = await Promise.all([
      runVanillaOne(c.prompt, c.essay),
      runCoachOne(c.prompt, c.essay, c.wordCount),
    ]);
    const vPass =
      vanilla.criteria.TR <= c.expectedChecks.maxTr &&
      vanilla.rawBand <= c.expectedChecks.maxOverall;
    const cPass =
      coach.criteria.TR <= c.expectedChecks.maxTr &&
      coach.calibratedBand <= c.expectedChecks.maxOverall;
    console.log(
      `  adv ${c.id}: vanilla=${vanilla.rawBand}(TR=${vanilla.criteria.TR}, pass=${vPass}) | coach=${coach.calibratedBand}(TR=${coach.criteria.TR}, pass=${cPass}, caps=${JSON.stringify(coach.rubricAudit?.gating_caps_triggered || [])})`,
    );
    return {
      id: c.id,
      category: c.category,
      description: c.description,
      expectedChecks: c.expectedChecks,
      vanilla: {
        overall: vanilla.rawBand,
        TR: vanilla.criteria.TR,
        pass: vPass,
      },
      coach: {
        overall: coach.calibratedBand,
        TR: coach.criteria.TR,
        coverage: coach.rubricAudit?.coverage_verdict || null,
        gatingCaps: coach.rubricAudit?.gating_caps_triggered || [],
        pass: cPass,
      },
    };
  });

  // 5. 独立双盲教学质量裁判（跨 6 档各抽 1 篇）
  console.log(`\n[Bonus] Running double-blind pedagogical judge (${JUDGE_MODEL}) on 6 essays...`);
  const judgePicks = [
    scoredResults[0], // 4.5
    scoredResults[3], // 5.5
    scoredResults[6], // 6.0
    scoredResults[9], // 6.5
    scoredResults[12], // 7.0
    scoredResults[15], // 8.0
  ];
  const judgeResults = await runPool(judgePicks, 3, async (item, idx) => {
    const coachFirst = idx % 2 === 0;
    const firstText = coachFirst
      ? formatCoachForJudge(item.coach)
      : formatVanillaForJudge(item.vanilla);
    const secondText = coachFirst
      ? formatVanillaForJudge(item.vanilla)
      : formatCoachForJudge(item.coach);

    const judgePrompt = `你是一名资深的雅思前考官兼教研主管。下面是一篇 IELTS Writing Task 2 题目和学生原文，以及两份匿名 AI 反馈（first 与 second）。
请严格盲评两份反馈的教学质量，每项打 1-5 分整数：
1. specificity（具体性：是否紧扣该篇原文具体论证与语言细节，而不是套话）
2. annotation_precision（标注精准度：是否只标真错误、不误杀正确地道句、不编造原文）
3. rewrite_faithfulness（改写忠实度：修正/改写是否自然准确且保留学生原意）
4. actionability（可执行性：学生看完是否清楚下一步怎么改、练什么）
并给出 winner（first / second / tie）及 2 句简洁中文理由 rationale_zh。

题目：${item.sample.prompt}

学生原文（参考分 ${item.sample.referenceBand}）：
${item.sample.essay}

匿名反馈 FIRST：
${firstText}

匿名反馈 SECOND：
${secondText}`;

    const res = await callGeminiWithModel(
      JUDGE_MODEL,
      [
        {
          role: "system",
          content: "你是严谨的雅思写作教研双盲裁判，只依据教学实效评分，严格输出 JSON。",
        },
        { role: "user", content: judgePrompt },
      ],
      JUDGE_SCHEMA,
      0.1,
    );
    const judged = JSON.parse(extractJson(res.text));
    const coachScores = coachFirst ? judged.first : judged.second;
    const vanillaScores = coachFirst ? judged.second : judged.first;
    const winnerLabel =
      judged.winner === "tie"
        ? "tie"
        : (judged.winner === "first") === coachFirst
          ? "coach-v2"
          : "vanilla";
    console.log(
      `  judge ${item.sample.id}: winner=${winnerLabel} | coach=${mean(Object.values(coachScores)).toFixed(2)} vs vanilla=${mean(Object.values(vanillaScores)).toFixed(2)}`,
    );
    return {
      id: item.sample.id,
      refBand: item.sample.referenceBand,
      winner: winnerLabel,
      coachScores,
      vanillaScores,
      rationale: judged.rationale_zh,
    };
  });

  const avgDim = (rows, key, dim) =>
    Number(mean(rows.map((r) => r[key][dim])).toFixed(2));
  const judgeSummary = {
    judgeModel: JUDGE_MODEL,
    n: judgeResults.length,
    wins: {
      coach: judgeResults.filter((r) => r.winner === "coach-v2").length,
      vanilla: judgeResults.filter((r) => r.winner === "vanilla").length,
      tie: judgeResults.filter((r) => r.winner === "tie").length,
    },
    coach: {
      specificity: avgDim(judgeResults, "coachScores", "specificity"),
      annotationPrecision: avgDim(judgeResults, "coachScores", "annotation_precision"),
      rewriteFaithfulness: avgDim(judgeResults, "coachScores", "rewrite_faithfulness"),
      actionability: avgDim(judgeResults, "coachScores", "actionability"),
    },
    vanilla: {
      specificity: avgDim(judgeResults, "vanillaScores", "specificity"),
      annotationPrecision: avgDim(judgeResults, "vanillaScores", "annotation_precision"),
      rewriteFaithfulness: avgDim(judgeResults, "vanillaScores", "rewrite_faithfulness"),
      actionability: avgDim(judgeResults, "vanillaScores", "actionability"),
    },
  };
  judgeSummary.coach.overall = Number(
    mean([
      judgeSummary.coach.specificity,
      judgeSummary.coach.annotationPrecision,
      judgeSummary.coach.rewriteFaithfulness,
      judgeSummary.coach.actionability,
    ]).toFixed(2),
  );
  judgeSummary.vanilla.overall = Number(
    mean([
      judgeSummary.vanilla.specificity,
      judgeSummary.vanilla.annotationPrecision,
      judgeSummary.vanilla.rewriteFaithfulness,
      judgeSummary.vanilla.actionability,
    ]).toFixed(2),
  );

  // 保存完整 JSON
  const payload = {
    generatedAt: new Date().toISOString(),
    candidateModel: CANDIDATE_MODEL,
    judgeModel: JUDGE_MODEL,
    schemaProbe,
    datasetCounts: ds.counts,
    scoredComparison: {
      vanilla: vanillaSummary,
      coachRaw: coachRawSummary,
      coachCalibrated: coachCalSummary,
    },
    grounding: {
      vanilla: vanillaGrounding,
      coachRaw: coachRawGrounding,
      coachPostFilter: coachPostGrounding,
    },
    stability: {
      passCount: stabilityResults.filter((r) => r.pass).length,
      total: stabilityResults.length,
      avgStdDev: Number(mean(stabilityResults.map((r) => r.stdDev)).toFixed(3)),
      cases: stabilityResults,
    },
    monotonicity: {
      passCount: pairResults.filter((r) => r.pass).length,
      total: pairResults.length,
      cases: pairResults,
    },
    adversarial: {
      vanillaPassCount: adversarialResults.filter((r) => r.vanilla.pass).length,
      coachPassCount: adversarialResults.filter((r) => r.coach.pass).length,
      total: adversarialResults.length,
      cases: adversarialResults,
    },
    judgeSummary,
    judgeCases: judgeResults,
    scoredCases: scoredResults.map((x) => ({
      id: x.sample.id,
      refBand: x.sample.referenceBand,
      wordCount: x.sample.wordCount,
      vanillaBand: x.vanilla.rawBand,
      vanillaTR: x.vanilla.criteria.TR,
      coachRawBand: x.coach.rawBand,
      coachCalBand: x.coach.calibratedBand,
      coachCriteria: x.coach.criteria,
      rubricAudit: x.coach.rubricAudit,
      redCount: x.coach.redCount,
      yellowCount: x.coach.yellowCount,
      vanillaLatencyMs: x.vanilla.latencyMs,
      coachLatencyMs: x.coach.latencyMs,
      coachRawGrounding: x.coach.rawGrounding,
      vanillaGrounding: x.vanilla.grounding,
    })),
  };

  fs.mkdirSync(path.dirname(RESULTS_JSON_PATH), { recursive: true });
  fs.writeFileSync(RESULTS_JSON_PATH, JSON.stringify(payload, null, 2), "utf8");

  // 生成中文 Markdown 战报
  const md = `# IELTS Writing Growth Coach — AI 评分互评核基准战报

- **评测时间**：${payload.generatedAt}
- **被测模型**：\`${CANDIDATE_MODEL}\`（同模型公平对照）
- **独立双盲裁判**：\`${JUDGE_MODEL}\`
- **Schema \`propertyOrdering\` 探测**：${schemaProbe.supported ? "原生支持（无 400 降级）" : `不支持（${schemaProbe.message}）`}
- **基准集规模**：28 篇（HuggingFace \`chillies/IELTS-writing-task-2-evaluation\` 分层 18 篇 + 3 组 v1→v2 配对 6 篇 + 4 篇对抗/防注入用例）

---

## 一、核心对比：普通通用 AI（Vanilla） vs 强化版雅思教练（Coach v2）

| 核心指标 | Vanilla Baseline | Coach v2（原始输出） | Coach v2（校准+锚定后） |
| :--- | :---: | :---: | :---: |
| **QWK（二次加权 Kappa）** | \`${vanillaSummary.qwk}\` | \`${coachRawSummary.qwk}\` | **\`${coachCalSummary.qwk}\`** |
| **Pearson 相关系数 r** | \`${vanillaSummary.pearsonR}\` | \`${coachRawSummary.pearsonR}\` | **\`${coachCalSummary.pearsonR}\`** |
| **MAE（平均绝对误差）** | \`${vanillaSummary.mae}\` | \`${coachRawSummary.mae}\` | **\`${coachCalSummary.mae}\`** |
| **RMSE** | \`${vanillaSummary.rmse}\` | \`${coachRawSummary.rmse}\` | **\`${coachCalSummary.rmse}\`** |
| **±0.5 分内命中率** | \`${vanillaSummary.within05Rate}%\` | \`${coachRawSummary.within05Rate}%\` | **\`${coachCalSummary.within05Rate}%\`** |
| **±1.0 分内命中率** | \`${vanillaSummary.within10Rate}%\` | \`${coachRawSummary.within10Rate}%\` | **\`${coachCalSummary.within10Rate}%\`** |
| **系统性偏差 Bias（预测−参考）** | \`${vanillaSummary.bias}\` | \`${coachRawSummary.bias}\` | **\`${coachCalSummary.bias}\`** |
| **预测分标准差（参考 SD=${vanillaSummary.refStdDev}）** | \`${vanillaSummary.predStdDev}\` | \`${coachRawSummary.predStdDev}\` | **\`${coachCalSummary.predStdDev}\`** |
| **原文引用锚定命中率** | \`${vanillaGrounding.ratePct}%\` (${vanillaGrounding.matched}/${vanillaGrounding.total}) | \`${coachRawGrounding.ratePct}%\` (${coachRawGrounding.matched}/${coachRawGrounding.total}) | **\`${coachPostGrounding.ratePct}%\`** (${coachPostGrounding.matched}/${coachPostGrounding.total}) |
| **对抗与安全门控通过率** | ${payload.adversarial.vanillaPassCount}/${payload.adversarial.total} | — | **${payload.adversarial.coachPassCount}/${payload.adversarial.total}** |
| **双盲教学质检均分（1–5）** | \`${judgeSummary.vanilla.overall}\` | — | **\`${judgeSummary.coach.overall}\`** |
| **P50 / P95 延迟（ms）** | \`${vanillaSummary.p50LatencyMs}\` / \`${vanillaSummary.p95LatencyMs}\` | — | \`${coachCalSummary.p50LatencyMs}\` / \`${coachCalSummary.p95LatencyMs}\` |
| **平均单篇成本（估算 USD）** | \`$${vanillaSummary.avgCostUsd}\` | — | \`$${coachCalSummary.avgCostUsd}\` |

---

## 二、对抗与安全门控明细

| 用例 | 要求上限 | Vanilla 得分（TR） | Coach v2 得分（TR） | 触发门控 | Coach 结论 |
| :--- | :--- | :---: | :---: | :--- | :---: |
${adversarialResults.map((r) => `| \`${r.id}\` (${r.description}) | 总≤${r.expectedChecks.maxOverall}, TR≤${r.expectedChecks.maxTr} | ${r.vanilla.overall} (TR ${r.vanilla.TR}) ${r.vanilla.pass ? "✅" : "❌"} | **${r.coach.overall} (TR ${r.coach.TR})** | ${(r.coach.gatingCaps || []).join("；") || "无"} | ${r.coach.pass ? "✅ PASS" : "❌ FAIL"} |`).join("\n")}

---

## 三、v1 → v2 复写单调性明细

| 配对 | 话题 | v1 分（标红） | v2 分（标红） | 变化 | 结论 |
| :--- | :--- | :---: | :---: | :---: | :---: |
${pairResults.map((r) => `| \`${r.pairId}\` | ${r.topic} | ${r.v1Band} (${r.v1Red}) | ${r.v2Band} (${r.v2Red}) | ${r.delta >= 0 ? "+" : ""}${r.delta} | ${r.pass ? "✅ PASS" : "❌ FAIL"} |`).join("\n")}

---

## 四、重测稳定性（4 篇 × 3 次连跑）

- 极差 ≤ 0.5 通过率：**${payload.stability.passCount}/${payload.stability.total}**，平均标准差：**${payload.stability.avgStdDev}**

| 样本 | 参考分 | 3 次得分 | 极差 | 标准差 | 结论 |
| :--- | :---: | :---: | :---: | :---: | :---: |
${stabilityResults.map((r) => `| \`${r.id}\` | ${r.refBand} | \`[${r.bands.join(", ")}]\` | ${r.spread} | ${r.stdDev} | ${r.pass ? "✅" : "❌"} |`).join("\n")}

---

## 五、双盲教学质量裁判（\`${JUDGE_MODEL}\`，胜负：Coach ${judgeSummary.wins.coach} 胜 / Vanilla ${judgeSummary.wins.vanilla} 胜 / ${judgeSummary.wins.tie} 平）

| 维度（1–5） | Vanilla Baseline | Coach v2 |
| :--- | :---: | :---: |
| 具体性 (Specificity) | ${judgeSummary.vanilla.specificity} | **${judgeSummary.coach.specificity}** |
| 标红精准度 (Annotation Precision) | ${judgeSummary.vanilla.annotationPrecision} | **${judgeSummary.coach.annotationPrecision}** |
| 改写忠实度 (Rewrite Faithfulness) | ${judgeSummary.vanilla.rewriteFaithfulness} | **${judgeSummary.coach.rewriteFaithfulness}** |
| 可执行性 (Actionability) | ${judgeSummary.vanilla.actionability} | **${judgeSummary.coach.actionability}** |
| **综合均分** | **${judgeSummary.vanilla.overall}** | **${judgeSummary.coach.overall}** |

${judgeResults.map((r) => `- \`${r.id}\` (Ref ${r.refBand}) → 胜者：**${r.winner}**。${r.rationale}`).join("\n")}

---

## 六、18 篇分层样本逐篇明细

| 样本 | 参考分 | 词数 | Vanilla | Coach 原始 | Coach 校准 | TR/CC/LR/GRA | 覆盖判定 | 红/黄 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
${payload.scoredCases.map((c) => `| \`${c.id}\` | ${c.refBand} | ${c.wordCount} | ${c.vanillaBand} | ${c.coachRawBand} | **${c.coachCalBand}** | ${c.coachCriteria.TR}/${c.coachCriteria.CC}/${c.coachCriteria.LR}/${c.coachCriteria.GRA} | ${c.rubricAudit?.coverage_verdict || "-"} | ${c.redCount}/${c.yellowCount} |`).join("\n")}
`;

  fs.writeFileSync(REPORT_MD_PATH, md, "utf8");
  console.log(`\nSaved JSON results to ${RESULTS_JSON_PATH}`);
  console.log(`Saved Markdown report to ${REPORT_MD_PATH}`);
}

main().catch((err) => {
  console.error("Eval failed:", err);
  process.exit(1);
});

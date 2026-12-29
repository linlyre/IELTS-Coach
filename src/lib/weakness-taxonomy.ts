export const CANONICAL_CRITERIA = [
  "Task Response",
  "Coherence & Cohesion",
  "Lexical Resource",
  "Grammar Range & Accuracy",
] as const;

export type CanonicalCriterion = (typeof CANONICAL_CRITERIA)[number];

export const CANONICAL_WEAKNESS_TAGS = [
  { tag: "回应不够完整", category: "Task Response", keywords: ["回应", "漏答", "未覆盖", "partial", "incomplete", "prompt", "address"] },
  { tag: "论点展开不足", category: "Task Response", keywords: ["展开不足", "论证不足", "泛泛", "论证深度", "underdeveloped", "broad claim", "development"] },
  { tag: "例子缺乏具体性", category: "Task Response", keywords: ["例子", "论据", "空泛", "example", "specific", "support"] },
  { tag: "立场不够一致", category: "Task Response", keywords: ["立场", "摇摆", "偏题", "position", "stance", "opinion", "consistent"] },
  { tag: "模板化表达偏多", category: "Task Response", keywords: ["模板", "万能句", "template", "memorized", "formulaic"] },
  { tag: "衔接机械", category: "Coherence & Cohesion", keywords: ["衔接", "连接词", "机械", "单一", "linking", "cohesive", "connector", "mechanical", "transition"] },
  { tag: "指代不清", category: "Coherence & Cohesion", keywords: ["指代", "referencing", "pronoun", "this/it", "unclear reference"] },
  { tag: "段落中心分散", category: "Coherence & Cohesion", keywords: ["段落", "中心", "逻辑", "结构", "推进", "progression", "paragraph", "organization", "unity"] },
  { tag: "词汇重复", category: "Lexical Resource", keywords: ["重复", "单一词汇", "多样性", "repetition", "repetitive", "limited range", "variety"] },
  { tag: "搭配不自然", category: "Lexical Resource", keywords: ["搭配", "中式", "表达不自然", "collocation", "chinglish", "unnatural", "phrasing"] },
  { tag: "用词偏口语化", category: "Lexical Resource", keywords: ["口语", "正式度", "笼统", "模糊", "vague", "informal", "register", "basic word", "imprecise"] },
  { tag: "词性或拼写错误", category: "Lexical Resource", keywords: ["词性", "拼写", "word form", "spelling", "part of speech"] },
  { tag: "主谓一致错误", category: "Grammar Range & Accuracy", keywords: ["主谓一致", "单三", "第三人称", "subject-verb", "agreement"] },
  { tag: "时态与语态错误", category: "Grammar Range & Accuracy", keywords: ["时态", "语态", "被动", "tense", "voice", "passive"] },
  { tag: "冠词与单复数错误", category: "Grammar Range & Accuracy", keywords: ["冠词", "单复数", "名词复数", "article", "plural", "singular", "countable"] },
  { tag: "从句结构错误", category: "Grammar Range & Accuracy", keywords: ["从句", "句法", "残句", "语法错误", "clause", "sentence structure", "fragment", "syntax", "modifier", "grammar error"] },
  { tag: "句式较单一", category: "Grammar Range & Accuracy", keywords: ["句式", "简单句", "复杂句", "sentence variety", "simple sentence", "complex sentence", "range"] },
  { tag: "标点与断句问题", category: "Grammar Range & Accuracy", keywords: ["标点", "逗号", "run-on", "comma splice", "punctuation"] },
] as const;

export type CanonicalWeaknessTag = (typeof CANONICAL_WEAKNESS_TAGS)[number]["tag"];

const CRITERION_ALIAS_MAP: Array<{ target: CanonicalCriterion; patterns: RegExp[] }> = [
  {
    target: "Task Response",
    patterns: [/task\s*response/i, /\btr\b/i, /任务回应/, /论证/, /审题/, /立场/],
  },
  {
    target: "Coherence & Cohesion",
    patterns: [/coherence/i, /cohesion/i, /\bcc\b/i, /连贯/, /衔接/, /段落/, /逻辑/],
  },
  {
    target: "Lexical Resource",
    patterns: [/lexical/i, /vocab/i, /\blr\b/i, /词汇/, /搭配/, /用词/],
  },
  {
    target: "Grammar Range & Accuracy",
    patterns: [/grammar/i, /grammatical/i, /\bgra\b/i, /语法/, /句式/, /主谓/, /时态/],
  },
];

export function normalizeCriterionName(raw: string): CanonicalCriterion {
  const value = raw.trim();

  for (const entry of CRITERION_ALIAS_MAP) {
    if (entry.patterns.some((pattern) => pattern.test(value))) {
      return entry.target;
    }
  }

  return "Task Response";
}

export function normalizeWeaknessTag(rawTag: string, category?: string): string {
  const cleaned = rawTag.trim();
  if (!cleaned) {
    return "论点展开不足";
  }

  const exact = CANONICAL_WEAKNESS_TAGS.find((entry) => entry.tag === cleaned);
  if (exact) {
    return exact.tag;
  }

  const lower = cleaned.toLowerCase();
  const normalizedCategory = category ? normalizeCriterionName(category) : null;

  const matchedSameCategory = normalizedCategory
    ? CANONICAL_WEAKNESS_TAGS.find(
        (entry) =>
          entry.category === normalizedCategory &&
          entry.keywords.some((keyword) => lower.includes(keyword.toLowerCase())),
      )
    : undefined;

  if (matchedSameCategory) {
    return matchedSameCategory.tag;
  }

  const matchedAny = CANONICAL_WEAKNESS_TAGS.find((entry) =>
    entry.keywords.some((keyword) => lower.includes(keyword.toLowerCase())),
  );

  return matchedAny?.tag ?? cleaned;
}

export function formatWeaknessTaxonomyForPrompt(): string {
  return CANONICAL_CRITERIA.map((criterion) => {
    const tags = CANONICAL_WEAKNESS_TAGS.filter((entry) => entry.category === criterion)
      .map((entry) => entry.tag)
      .join("、");
    return `- ${criterion}: ${tags}`;
  }).join("\n");
}

export type HighlightAnnotation = {
  id: string;
  text: string;
  type: "red" | "yellow";
};

export type HighlightSegment = {
  key: string;
  text: string;
  annotation?: HighlightAnnotation;
};

type MatchRange = {
  start: number;
  end: number;
  annotation: HighlightAnnotation;
};

type NormalizedTextMap = {
  normalized: string;
  originalIndices: number[];
};

/**
 * 将文本归一化（忽略多余空白、大小写与常见中英文标点差异），
 * 同时保留每个归一化字符对应的原始字符串索引，便于精确反映射回原文。
 */
function buildNormalizedMap(input: string): NormalizedTextMap {
  let normalized = "";
  const originalIndices: number[] = [];
  let lastWasSpace = true;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (/[A-Za-z0-9]/.test(ch)) {
      normalized += ch.toLowerCase();
      originalIndices.push(i);
      lastWasSpace = false;
    } else if (/[\s\u00A0]/.test(ch)) {
      if (!lastWasSpace) {
        normalized += " ";
        originalIndices.push(i);
        lastWasSpace = true;
      }
    }
    // 忽略标点符号差异（如弯引号、多余逗号、句末句号差异）
  }

  while (normalized.endsWith(" ")) {
    normalized = normalized.slice(0, -1);
    originalIndices.pop();
  }

  return { normalized, originalIndices };
}

function findAnnotationRange(
  paragraph: string,
  paragraphMap: NormalizedTextMap,
  annotation: HighlightAnnotation,
): { start: number; end: number } | null {
  const needle = annotation.text.trim();
  if (!needle) {
    return null;
  }

  // 1. 优先精确匹配
  const exactStart = paragraph.indexOf(needle);
  if (exactStart >= 0) {
    return { start: exactStart, end: exactStart + needle.length };
  }

  // 2. 忽略大小写匹配
  const lowerStart = paragraph.toLowerCase().indexOf(needle.toLowerCase());
  if (lowerStart >= 0) {
    return { start: lowerStart, end: lowerStart + needle.length };
  }

  // 3. 归一化模糊匹配（容忍标点/空白差异）
  const needleNormalized = buildNormalizedMap(needle).normalized;
  if (needleNormalized.length < 8) {
    return null;
  }

  const normStart = paragraphMap.normalized.indexOf(needleNormalized);
  if (normStart < 0) {
    return null;
  }

  const normEnd = normStart + needleNormalized.length - 1;
  const origStart = paragraphMap.originalIndices[normStart];
  const origEndInclusive = paragraphMap.originalIndices[normEnd];

  if (origStart === undefined || origEndInclusive === undefined) {
    return null;
  }

  let end = origEndInclusive + 1;
  // 若原文末尾紧跟句号/问号/感叹号，一并纳入高亮更自然
  while (end < paragraph.length && /[.,!?;:"'”’)]/.test(paragraph[end])) {
    end += 1;
  }

  return { start: origStart, end };
}

/**
 * 在整篇英文作文中查找模型引用的原句/短语。
 * 若命中则返回学生原文中的精确切片；若完全未命中（幻觉引用）返回 null。
 */
export function findGroundedExcerptInEssay(
  essayText: string,
  quote: string,
): string | null {
  const needle = quote.trim();
  if (!essayText || !needle) {
    return null;
  }

  const paragraphs = essayText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  for (const paragraph of paragraphs) {
    const paragraphMap = buildNormalizedMap(paragraph);
    const range = findAnnotationRange(paragraph, paragraphMap, {
      id: "grounding-check",
      text: needle,
      type: "red",
    });
    if (range && range.end > range.start) {
      return paragraph.slice(range.start, range.end).trim();
    }
  }

  return null;
}

/**
 * 构建非重叠、严格单调递增的高亮片段列表。
 * 规则：按 start 升序；start 相同优先 red 或更短精准错误；已覆盖区域直接跳过，杜绝重复渲染。
 */
export function buildHighlightedSegments(
  paragraph: string,
  annotations: HighlightAnnotation[],
): HighlightSegment[] {
  if (!paragraph || annotations.length === 0) {
    return [{ key: "plain-0", text: paragraph }];
  }

  const paragraphMap = buildNormalizedMap(paragraph);
  const rawMatches: MatchRange[] = [];

  for (const annotation of annotations) {
    const range = findAnnotationRange(paragraph, paragraphMap, annotation);
    if (range && range.end > range.start) {
      rawMatches.push({ ...range, annotation });
    }
  }

  if (rawMatches.length === 0) {
    return [{ key: "plain-0", text: paragraph }];
  }

  rawMatches.sort((a, b) => {
    if (a.start !== b.start) {
      return a.start - b.start;
    }

    if (a.annotation.type !== b.annotation.type) {
      return a.annotation.type === "red" ? -1 : 1;
    }

    return a.end - a.start - (b.end - b.start);
  });

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const match of rawMatches) {
    // 跳过已完全重叠或部分重叠的区间，确保 cursor 单调递增
    if (match.start < cursor) {
      continue;
    }

    if (match.start > cursor) {
      segments.push({
        key: `plain-${cursor}`,
        text: paragraph.slice(cursor, match.start),
      });
    }

    segments.push({
      annotation: match.annotation,
      key: `mark-${match.annotation.id}-${match.start}`,
      text: paragraph.slice(match.start, match.end),
    });

    cursor = match.end;
  }

  if (cursor < paragraph.length) {
    segments.push({
      key: `plain-${cursor}`,
      text: paragraph.slice(cursor),
    });
  }

  return segments;
}

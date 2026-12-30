export type DiffToken = {
  type: "same" | "del" | "ins";
  text: string;
};

/**
 * 将英文句子切分为词、数字、标点与空白 token，便于精确词级 Diff 且保留原始标点与间距。
 */
function tokenize(input: string): string[] {
  return input.match(/[A-Za-z0-9'’-]+|[^\sA-Za-z0-9'’-]+|\s+/g) ?? [];
}

/**
 * 基于 LCS（最长公共子序列）生成轻量的英文词级 Diff。
 * 若原句与修改句完全一致，则全部标记为 same。
 */
export function computeWordDiff(original: string, revised: string): DiffToken[] {
  const a = tokenize(original.trim());
  const b = tokenize(revised.trim());

  if (a.length === 0 && b.length === 0) {
    return [];
  }

  const m = a.length;
  const n = b.length;

  // 避免超长段落导致 DP 内存暴涨
  if (m * n > 25_000) {
    return [
      { text: original.trim(), type: "del" },
      { text: " ", type: "same" },
      { text: revised.trim(), type: "ins" },
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ text: a[i], type: "same" });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ text: a[i], type: "del" });
      i += 1;
    } else {
      raw.push({ text: b[j], type: "ins" });
      j += 1;
    }
  }

  while (i < m) {
    raw.push({ text: a[i], type: "del" });
    i += 1;
  }

  while (j < n) {
    raw.push({ text: b[j], type: "ins" });
    j += 1;
  }

  // 合并相邻同类型 token，避免 DOM 过碎且让删除/新增色块更连续美观
  const merged: DiffToken[] = [];
  for (const token of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.text += token.text;
    } else {
      merged.push({ ...token });
    }
  }

  // 若仅为纯空白差异，回退为 same
  return merged.map((token) => {
    if (token.type !== "same" && token.text.trim() === "") {
      return { ...token, type: "same" };
    }
    return token;
  });
}

import { isValidTargetBandOption } from "@/lib/profile-options";

export const MAX_QUESTION_PROMPT_LENGTH = 1500;
export const MIN_ESSAY_WORDS = 150;
export const RECOMMENDED_ESSAY_WORDS = 250;
export const MAX_ESSAY_WORDS = 1200;
export const MAX_ESSAY_LENGTH = 10_000;

export function countEnglishWords(text: string) {
  return text.match(/[A-Za-z]+(?:[-'][A-Za-z]+)*/g)?.length ?? 0;
}

export function isPrimarilyEnglish(text: string) {
  const latinLetters = text.match(/[A-Za-z]/g)?.length ?? 0;
  const cjkCharacters = text.match(/[\u3400-\u9FFF]/g)?.length ?? 0;
  const meaningfulCharacters = latinLetters + cjkCharacters;

  return latinLetters >= 80 && meaningfulCharacters > 0
    ? latinLetters / meaningfulCharacters >= 0.8
    : false;
}

export function isValidTargetBand(value: number) {
  return isValidTargetBandOption(value);
}

type WritingSubmissionValidation =
  | {
      ok: true;
      data: {
        questionPrompt: string;
        essayText: string;
        targetBand: number;
        wordCount: number;
      };
    }
  | {
      ok: false;
      error: string;
    };

export function validateWritingSubmission(input: {
  questionPrompt: string;
  essayText: string;
  targetBand: number;
}): WritingSubmissionValidation {
  const questionPrompt = input.questionPrompt.trim();
  const essayText = input.essayText.trim();
  const wordCount = countEnglishWords(essayText);

  if (!questionPrompt) {
    return { error: "请先填写 Task 2 题目。", ok: false };
  }

  if (questionPrompt.length > MAX_QUESTION_PROMPT_LENGTH) {
    return {
      error: `题目内容过长，请控制在 ${MAX_QUESTION_PROMPT_LENGTH} 字符以内。`,
      ok: false,
    };
  }

  if (!essayText) {
    return { error: "请先填写你的英文作文。", ok: false };
  }

  if (essayText.length > MAX_ESSAY_LENGTH) {
    return {
      error: `作文内容过长，请控制在 ${MAX_ESSAY_LENGTH} 字符以内。`,
      ok: false,
    };
  }

  if (!isValidTargetBand(input.targetBand)) {
    return { error: "请选择有效的目标分数。", ok: false };
  }

  if (!isPrimarilyEnglish(essayText)) {
    return { error: "请提交以英文为主的作文。", ok: false };
  }

  if (wordCount < MIN_ESSAY_WORDS) {
    return { error: `Task 2 作文最低允许 ${MIN_ESSAY_WORDS} words。`, ok: false };
  }

  if (wordCount > MAX_ESSAY_WORDS) {
    return {
      error: `Task 2 作文最多支持 ${MAX_ESSAY_WORDS} words，请精简后再提交。`,
      ok: false,
    };
  }

  return {
    data: {
      essayText,
      questionPrompt,
      targetBand: input.targetBand,
      wordCount,
    },
    ok: true,
  };
}

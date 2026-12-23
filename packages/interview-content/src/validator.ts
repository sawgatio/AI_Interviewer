import {
  InterviewModuleContentSchema,
  type InterviewModuleContent,
  type InterviewQuestionContent,
} from "./schemas/interview-module.schema.js";

export interface ContentValidationIssue {
  level: "error" | "warning";
  code: string;
  message: string;
  moduleSlug?: string;
  questionId?: string;
}

export interface ContentValidationResult {
  valid: boolean;
  moduleCount: number;
  questionCount: number;
  round1Count: number;
  round2Count: number;
  issues: ContentValidationIssue[];
}

export function validateInterviewModules(rawModules: unknown[]): ContentValidationResult {
  const issues: ContentValidationIssue[] = [];
  const parsedModules: InterviewModuleContent[] = [];
  const seenModuleSlugs = new Set<string>();
  const seenQuestionIds = new Set<string>();
  const seenOrders = new Set<number>();

  for (const raw of rawModules) {
    const parsed = InterviewModuleContentSchema.safeParse(raw);
    if (!parsed.success) {
      issues.push({
        level: "error",
        code: "SCHEMA_VALIDATION_FAILED",
        message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      });
      continue;
    }

    const mod = parsed.data;
    if (seenModuleSlugs.has(mod.slug)) {
      issues.push({
        level: "error",
        code: "DUPLICATE_MODULE_SLUG",
        moduleSlug: mod.slug,
        message: `Duplicate module slug: ${mod.slug}`,
      });
      continue;
    }
    seenModuleSlugs.add(mod.slug);
    parsedModules.push(mod);

    for (const q of mod.questions) {
      validateSingleQuestion(mod, q, seenQuestionIds, seenOrders, issues);
    }
  }

  const allQuestions = parsedModules.flatMap((m) => m.questions);
  const round1Count = allQuestions.filter((q) => q.round === 1).length;
  const round2Count = allQuestions.filter((q) => q.round === 2).length;

  if (allQuestions.length !== 20) {
    issues.push({
      level: "warning",
      code: "NON_STANDARD_QUESTION_COUNT",
      message: `Expected 20 questions for a full two-round interview, found ${allQuestions.length}`,
    });
  }

  return {
    valid: issues.every((i) => i.level !== "error"),
    moduleCount: parsedModules.length,
    questionCount: allQuestions.length,
    round1Count,
    round2Count,
    issues,
  };
}

function validateSingleQuestion(
  mod: InterviewModuleContent,
  q: InterviewQuestionContent,
  seenQuestionIds: Set<string>,
  seenOrders: Set<number>,
  issues: ContentValidationIssue[],
): void {
  if (q.moduleSlug !== mod.slug) {
    issues.push({
      level: "error",
      code: "MODULE_SLUG_MISMATCH",
      moduleSlug: mod.slug,
      questionId: q.id,
      message: `Question ${q.id} references moduleSlug '${q.moduleSlug}' inside module '${mod.slug}'`,
    });
  }

  if (seenQuestionIds.has(q.id)) {
    issues.push({
      level: "error",
      code: "DUPLICATE_QUESTION_ID",
      moduleSlug: mod.slug,
      questionId: q.id,
      message: `Duplicate question ID: ${q.id}`,
    });
  }
  seenQuestionIds.add(q.id);

  if (seenOrders.has(q.order)) {
    issues.push({
      level: "error",
      code: "DUPLICATE_QUESTION_ORDER",
      moduleSlug: mod.slug,
      questionId: q.id,
      message: `Duplicate question order: ${q.order}`,
    });
  }
  seenOrders.add(q.order);

  const expectedRound = q.order <= 10 ? 1 : 2;
  if (q.round !== expectedRound) {
    issues.push({
      level: "error",
      code: "INVALID_ROUND_ASSIGNMENT",
      moduleSlug: mod.slug,
      questionId: q.id,
      message: `Question ${q.id} at order ${q.order} must be in round ${expectedRound}, got ${q.round}`,
    });
  }
}

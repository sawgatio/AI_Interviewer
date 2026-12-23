import nodeRuntime from "./modules/node-runtime.json" with { type: "json" };
import javascriptTypescript from "./modules/javascript-typescript.json" with { type: "json" };
import expressApiDesign from "./modules/express-api-design.json" with { type: "json" };
import postgresql from "./modules/postgresql.json" with { type: "json" };
import redis from "./modules/redis.json" with { type: "json" };
import concurrency from "./modules/concurrency.json" with { type: "json" };
import security from "./modules/security.json" with { type: "json" };
import systemDesign from "./modules/system-design.json" with { type: "json" };
import {
  InterviewModuleContentSchema,
  type InterviewModuleContent,
  type InterviewQuestionContent,
} from "./schemas/interview-module.schema.js";

export * from "./schemas/interview-module.schema.js";
export * from "./validator.js";

const RAW_MODULES = [
  nodeRuntime,
  javascriptTypescript,
  expressApiDesign,
  postgresql,
  redis,
  concurrency,
  security,
  systemDesign,
];

export const INTERVIEW_MODULES: readonly InterviewModuleContent[] = RAW_MODULES.map((raw) =>
  InterviewModuleContentSchema.parse(raw),
);

export const REGISTERED_CONTENT_MODULE_SLUGS: readonly string[] = INTERVIEW_MODULES.map(
  (m) => m.slug,
);

export function getAllQuestionsOrdered(): InterviewQuestionContent[] {
  return INTERVIEW_MODULES.flatMap((m) => m.questions).sort((a, b) => a.order - b.order);
}

export function getModulesBySlugs(slugs: readonly string[]): InterviewModuleContent[] {
  const allowed = new Set(slugs);
  return INTERVIEW_MODULES.filter((m) => allowed.has(m.slug));
}

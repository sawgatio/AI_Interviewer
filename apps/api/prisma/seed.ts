import "dotenv/config";
import { INTERVIEW_MODULES } from "@ai-interviewer/interview-content";
import { createPrismaClient } from "../src/database/client.js";
import { InterviewModuleRepository } from "../src/database/repositories/index.js";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to seed interview modules");
  }

  const prisma = createPrismaClient(databaseUrl);
  const moduleRepo = new InterviewModuleRepository(prisma);

  try {
    let totalQuestions = 0;
    for (const mod of INTERVIEW_MODULES) {
      const savedMod = await moduleRepo.upsertModule({
        slug: mod.slug,
        title: mod.title,
        description: mod.description,
        ...(mod.sourceFile ? { sourceFile: mod.sourceFile } : {}),
        isActive: true,
      });

      for (const q of mod.questions) {
        await moduleRepo.upsertQuestion({
          externalKey: q.id,
          moduleId: savedMod.id,
          round: q.round,
          defaultOrder: q.order,
          topic: q.topic,
          difficulty: q.difficulty,
          candidatePrompt: q.candidatePrompt,
          ...(q.context ? { context: q.context } : {}),
          ...(q.codeSnippet ? { codeSnippet: q.codeSnippet } : {}),
          tags: q.tags,
          followUpQuestions: q.followUpQuestions,
          evaluationCriteria: q.evaluationCriteria,
          expectedSignals: q.expectedSignals,
          commonMisconceptions: q.commonMisconceptions,
        });
        totalQuestions += 1;
      }
    }
    console.log(
      `Seeded ${INTERVIEW_MODULES.length} interview modules and ${totalQuestions} questions.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

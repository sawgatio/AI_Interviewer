import { Router, type RequestHandler } from "express";
import type { PrismaClient } from "@prisma/client";

export interface PublicModuleDTO {
  slug: string;
  title: string;
  description: string;
  questionCount: number;
  round1Count: number;
  round2Count: number;
}

export function createModulesRouter(prisma: PrismaClient): Router {
  const router = Router();

  const list: RequestHandler = async (_req, res) => {
    const modules = await prisma.interviewModule.findMany({
      where: { isActive: true },
      orderBy: { slug: "asc" },
      include: {
        questions: {
          select: { round: true },
        },
      },
    });

    const data: PublicModuleDTO[] = modules.map((mod) => ({
      slug: mod.slug,
      title: mod.title,
      description: mod.description,
      questionCount: mod.questions.length,
      round1Count: mod.questions.filter((q) => q.round === 1).length,
      round2Count: mod.questions.filter((q) => q.round === 2).length,
    }));

    res.status(200).json({ data });
  };

  router.get("/", list);
  return router;
}

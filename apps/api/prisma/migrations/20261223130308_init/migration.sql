-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('JUNIOR', 'MID', 'SENIOR', 'STAFF');

-- CreateEnum
CREATE TYPE "InterviewMode" AS ENUM ('REALISTIC', 'PRACTICE');

-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('CREATED', 'READY', 'IN_PROGRESS', 'PAUSED', 'COMPLETED', 'ABANDONED', 'FAILED');

-- CreateEnum
CREATE TYPE "QuestionAttemptStatus" AS ENUM ('PENDING', 'ASKED', 'ANSWERING', 'FOLLOW_UP', 'EVALUATED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TranscriptSpeaker" AS ENUM ('INTERVIEWER', 'CANDIDATE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "TranscriptKind" AS ENUM ('MAIN_QUESTION', 'ANSWER', 'FOLLOW_UP', 'FOLLOW_UP_ANSWER', 'SYSTEM_NOTE');

-- CreateEnum
CREATE TYPE "ReportType" AS ENUM ('ROUND_1', 'FINAL');

-- CreateEnum
CREATE TYPE "HiringRecommendation" AS ENUM ('STRONG_HIRE', 'HIRE', 'BORDERLINE', 'NOT_YET_READY');

-- CreateEnum
CREATE TYPE "VoiceSessionStatus" AS ENUM ('ACTIVE', 'CLOSED', 'FAILED');

-- CreateTable
CREATE TABLE "CandidateProfile" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "currentRole" TEXT,
    "yearsOfExperience" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "targetRole" TEXT NOT NULL,
    "experienceLevel" "ExperienceLevel" NOT NULL,
    "techStack" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CandidateProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewModule" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sourceFile" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewQuestion" (
    "id" TEXT NOT NULL,
    "externalKey" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "defaultOrder" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL,
    "candidatePrompt" TEXT NOT NULL,
    "context" TEXT,
    "codeSnippet" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "followUpQuestions" JSONB NOT NULL,
    "evaluationCriteria" JSONB NOT NULL,
    "expectedSignals" JSONB NOT NULL,
    "commonMisconceptions" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "experienceLevel" "ExperienceLevel" NOT NULL,
    "mode" "InterviewMode" NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'CREATED',
    "currentRound" INTEGER NOT NULL DEFAULT 1,
    "currentOrder" INTEGER,
    "maxFollowUpsPerQuestion" INTEGER NOT NULL DEFAULT 3,
    "transcriptConsentGranted" BOOLEAN NOT NULL DEFAULT false,
    "round1CompletedAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSessionModule" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewSessionModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionQuestionAttempt" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "status" "QuestionAttemptStatus" NOT NULL DEFAULT 'PENDING',
    "followUpCount" INTEGER NOT NULL DEFAULT 0,
    "askedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SessionQuestionAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranscriptEntry" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "attemptId" TEXT,
    "speaker" "TranscriptSpeaker" NOT NULL,
    "kind" "TranscriptKind" NOT NULL,
    "content" TEXT NOT NULL,
    "sequenceNumber" INTEGER NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TranscriptEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionEvaluation" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "conceptualScore" DOUBLE PRECISION NOT NULL,
    "technicalDepthScore" DOUBLE PRECISION NOT NULL,
    "practicalApplicationScore" DOUBLE PRECISION NOT NULL,
    "problemSolvingScore" DOUBLE PRECISION NOT NULL,
    "communicationScore" DOUBLE PRECISION NOT NULL,
    "correctPoints" JSONB NOT NULL,
    "incorrectPoints" JSONB NOT NULL,
    "missingConcepts" JSONB NOT NULL,
    "evidence" JSONB NOT NULL,
    "misconceptions" JSONB NOT NULL,
    "hiringExpectation" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "evaluatorModel" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewReport" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "type" "ReportType" NOT NULL,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL,
    "recommendation" "HiringRecommendation",
    "summaryJson" JSONB NOT NULL,
    "evaluatorModel" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoiceSessionRecord" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" "VoiceSessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "externalSessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "VoiceSessionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CandidateProfile_email_key" ON "CandidateProfile"("email");

-- CreateIndex
CREATE INDEX "CandidateProfile_experienceLevel_idx" ON "CandidateProfile"("experienceLevel");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewModule_slug_key" ON "InterviewModule"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewQuestion_externalKey_key" ON "InterviewQuestion"("externalKey");

-- CreateIndex
CREATE INDEX "InterviewQuestion_moduleId_round_idx" ON "InterviewQuestion"("moduleId", "round");

-- CreateIndex
CREATE INDEX "InterviewSession_candidateId_createdAt_idx" ON "InterviewSession"("candidateId", "createdAt");

-- CreateIndex
CREATE INDEX "InterviewSession_status_idx" ON "InterviewSession"("status");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewSessionModule_sessionId_moduleId_key" ON "InterviewSessionModule"("sessionId", "moduleId");

-- CreateIndex
CREATE INDEX "SessionQuestionAttempt_sessionId_status_idx" ON "SessionQuestionAttempt"("sessionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SessionQuestionAttempt_sessionId_order_key" ON "SessionQuestionAttempt"("sessionId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "SessionQuestionAttempt_sessionId_questionId_key" ON "SessionQuestionAttempt"("sessionId", "questionId");

-- CreateIndex
CREATE INDEX "TranscriptEntry_sessionId_attemptId_idx" ON "TranscriptEntry"("sessionId", "attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "TranscriptEntry_sessionId_sequenceNumber_key" ON "TranscriptEntry"("sessionId", "sequenceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "TranscriptEntry_sessionId_idempotencyKey_key" ON "TranscriptEntry"("sessionId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionEvaluation_attemptId_key" ON "QuestionEvaluation"("attemptId");

-- CreateIndex
CREATE INDEX "QuestionEvaluation_sessionId_idx" ON "QuestionEvaluation"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewReport_sessionId_type_key" ON "InterviewReport"("sessionId", "type");

-- CreateIndex
CREATE INDEX "VoiceSessionRecord_sessionId_status_idx" ON "VoiceSessionRecord"("sessionId", "status");

-- AddForeignKey
ALTER TABLE "InterviewQuestion" ADD CONSTRAINT "InterviewQuestion_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "InterviewModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSessionModule" ADD CONSTRAINT "InterviewSessionModule_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSessionModule" ADD CONSTRAINT "InterviewSessionModule_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "InterviewModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionQuestionAttempt" ADD CONSTRAINT "SessionQuestionAttempt_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionQuestionAttempt" ADD CONSTRAINT "SessionQuestionAttempt_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "InterviewQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TranscriptEntry" ADD CONSTRAINT "TranscriptEntry_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TranscriptEntry" ADD CONSTRAINT "TranscriptEntry_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "SessionQuestionAttempt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionEvaluation" ADD CONSTRAINT "QuestionEvaluation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionEvaluation" ADD CONSTRAINT "QuestionEvaluation_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "SessionQuestionAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewReport" ADD CONSTRAINT "InterviewReport_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoiceSessionRecord" ADD CONSTRAINT "VoiceSessionRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

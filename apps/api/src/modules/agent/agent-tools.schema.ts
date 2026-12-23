import { z } from "zod";

export const AgentToolInvocationSchema = z.discriminatedUnion("tool", [
  z.object({
    tool: z.literal("get_interview_state"),
    args: z.object({}).strict().default({}),
  }),
  z.object({
    tool: z.literal("get_current_question"),
    args: z.object({}).strict().default({}),
  }),
  z.object({
    tool: z.literal("record_candidate_response"),
    args: z
      .object({
        content: z.string().trim().min(1).max(15000),
        questionOrder: z.number().int().min(1).max(20).optional(),
        idempotencyKey: z.string().trim().min(1).max(128).optional(),
      })
      .strict(),
  }),
  z.object({
    tool: z.literal("request_follow_up"),
    args: z
      .object({
        prompt: z.string().trim().min(1).max(2000),
        questionOrder: z.number().int().min(1).max(20).optional(),
        idempotencyKey: z.string().trim().min(1).max(128).optional(),
      })
      .strict(),
  }),
  z.object({
    tool: z.literal("complete_current_question"),
    args: z
      .object({
        questionOrder: z.number().int().min(1).max(20).optional(),
        idempotencyKey: z.string().trim().min(1).max(128).optional(),
      })
      .strict()
      .default({}),
  }),
  z.object({
    tool: z.literal("pause_interview"),
    args: z.object({}).strict().default({}),
  }),
  z.object({
    tool: z.literal("end_interview"),
    args: z.object({}).strict().default({}),
  }),
]);

export type AgentToolInvocation = z.infer<typeof AgentToolInvocationSchema>;

/**
 * Gemini Live function-declaration descriptors matching the validated backend tool gate.
 */
export const INTERVIEW_AGENT_TOOL_DECLARATIONS = [
  {
    name: "get_interview_state",
    description: "Retrieve current round, active question order, status, and remaining follow-ups.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "get_current_question",
    description: "Retrieve the single currently active main interview question.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "record_candidate_response",
    description: "Record the candidate's spoken answer for the active question.",
    parameters: {
      type: "OBJECT",
      properties: {
        content: { type: "STRING", description: "Candidate answer transcript." },
        questionOrder: { type: "INTEGER", description: "Active question order (1-20)." },
      },
      required: ["content"],
    },
  },
  {
    name: "request_follow_up",
    description:
      "Request permission to ask an adaptive follow-up on the active question (does not advance main question count).",
    parameters: {
      type: "OBJECT",
      properties: {
        prompt: { type: "STRING", description: "Adaptive follow-up question to ask." },
      },
      required: ["prompt"],
    },
  },
  {
    name: "complete_current_question",
    description: "Mark the active main question complete and advance to the next main question.",
    parameters: {
      type: "OBJECT",
      properties: {
        questionOrder: { type: "INTEGER", description: "Order of the question being completed." },
      },
    },
  },
  {
    name: "pause_interview",
    description: "Pause the interview cleanly at the current question.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "end_interview",
    description: "End the interview early at the candidate's explicit request.",
    parameters: { type: "OBJECT", properties: {} },
  },
] as const;

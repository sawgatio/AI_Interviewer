import type {
  InterviewSessionRepository,
  TranscriptRepository,
} from "../../database/repositories/index.js";
import { assertCandidateOwnership } from "../../shared/engine-errors.js";
import { notFoundError } from "../../shared/errors.js";
import type { InterviewService } from "../interviews/interview.service.js";
import { buildInterviewerSystemPrompt } from "./agent-prompt.builder.js";
import {
  INTERVIEW_AGENT_TOOL_DECLARATIONS,
  type AgentToolInvocation,
} from "./agent-tools.schema.js";

export class AgentToolsService {
  constructor(
    private readonly interviewService: InterviewService,
    private readonly sessionRepo: InterviewSessionRepository,
    private readonly transcriptRepo: TranscriptRepository,
  ) {}

  async getPromptContext(interviewSessionId: string, requesterCandidateId?: string) {
    const session = await this.sessionRepo.findByIdWithDetails(interviewSessionId);
    if (!session) {
      throw notFoundError(`Interview session ${interviewSessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const transcript = await this.transcriptRepo.listBySession(interviewSessionId);
    return {
      systemInstruction: buildInterviewerSystemPrompt(session, transcript),
      tools: INTERVIEW_AGENT_TOOL_DECLARATIONS,
    };
  }

  async executeTool(
    interviewSessionId: string,
    invocation: AgentToolInvocation,
    requesterCandidateId?: string,
  ): Promise<{ tool: string; result: unknown }> {
    switch (invocation.tool) {
      case "get_interview_state": {
        const result = await this.interviewService.getById(
          interviewSessionId,
          requesterCandidateId,
        );
        return { tool: invocation.tool, result };
      }
      case "get_current_question": {
        const result = await this.interviewService.getCurrentQuestion(
          interviewSessionId,
          requesterCandidateId,
        );
        return { tool: invocation.tool, result };
      }
      case "record_candidate_response": {
        const result = await this.interviewService.submitAnswer(
          interviewSessionId,
          invocation.args,
          requesterCandidateId,
        );
        return { tool: invocation.tool, result };
      }
      case "request_follow_up": {
        const result = await this.interviewService.addFollowUp(
          interviewSessionId,
          invocation.args,
          requesterCandidateId,
        );
        return { tool: invocation.tool, result };
      }
      case "complete_current_question": {
        const result = await this.interviewService.completeQuestion(
          interviewSessionId,
          invocation.args,
          requesterCandidateId,
        );
        return { tool: invocation.tool, result };
      }
      case "pause_interview": {
        const result = await this.interviewService.pause(interviewSessionId, requesterCandidateId);
        return { tool: invocation.tool, result };
      }
      case "end_interview": {
        const result = await this.interviewService.end(interviewSessionId, requesterCandidateId);
        return { tool: invocation.tool, result };
      }
    }
  }
}

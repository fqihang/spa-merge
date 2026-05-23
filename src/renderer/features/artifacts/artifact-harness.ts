import type { ViewKey } from "../../app-types";
import type { Lead, Thread, ThreadInput } from "../../types";
import {
  artifactViewKeys,
  getArtifactModuleByType,
  type ArtifactViewKey
} from "./artifact-modules";

export type ArtifactCreateMode = "page" | "modal";

export interface ArtifactCreateDraft {
  mode: ArtifactCreateMode;
  input: ThreadInput;
  sourceThread?: Thread;
  sourceLead?: Lead;
  correctionInstruction?: string;
}

export function isArtifactView(view: ViewKey): view is ArtifactViewKey {
  return artifactViewKeys.includes(view as ArtifactViewKey);
}

export function createEmptyArtifactDraft(type: Thread["type"], mode: ArtifactCreateMode): ArtifactCreateDraft {
  const module = getArtifactModuleByType(type);
  return {
    mode,
    input: module.defaultDraft()
  };
}

export function createCorrectionArtifactDraft(input: {
  sourceThread: Thread;
  sourceLead?: Lead;
  targetType: Thread["type"];
  instruction: string;
  suggestedInput?: Partial<ThreadInput>;
}): ArtifactCreateDraft {
  const sourceRaw = input.sourceLead?.raw_content || input.sourceThread.description;
  return {
    mode: "modal",
    sourceThread: input.sourceThread,
    sourceLead: input.sourceLead,
    correctionInstruction: input.instruction,
    input: {
      type: input.targetType,
      lead_id: input.sourceThread.lead_id,
      title: input.suggestedInput?.title ?? input.sourceThread.title,
      description: input.suggestedInput?.description ?? sourceRaw,
      problem: input.suggestedInput?.problem ?? input.sourceThread.problem,
      question: input.suggestedInput?.question ?? input.sourceThread.question,
      answer: input.suggestedInput?.answer ?? input.sourceThread.answer,
      knowledge_tags: input.suggestedInput?.knowledge_tags ?? [getArtifactModuleByType(input.targetType).knowledgeTag],
      classification_tags: input.suggestedInput?.classification_tags ?? input.sourceThread.classification_tags,
      meta: {
        ...(input.suggestedInput?.meta ?? {}),
        correction_from_thread_id: input.sourceThread.id,
        correction_from_type: input.sourceThread.type,
        correction_instruction: input.instruction
      }
    }
  };
}

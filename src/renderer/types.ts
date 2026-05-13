import type {
  Dashboard,
  EntryStatus,
  EntryType,
  Lead,
  LeadInput,
  MemoryEntry,
  Project,
  ProjectInput,
  Thread,
  ThreadInput,
  WeeklyDraft,
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainTestResult
} from "../shared/types";

export type {
  Dashboard,
  EntryStatus,
  EntryType,
  Lead,
  LeadInput,
  MemoryEntry,
  Project,
  ProjectInput,
  Thread,
  ThreadInput,
  WeeklyDraft,
  BrainConfigResponse,
  BrainLlmProviderPublicConfig,
  BrainPromptConfig,
  BrainPromptKey,
  BrainProvider,
  BrainTestResult
};

export interface TopicSummary {
  name: string;
  count: number;
}

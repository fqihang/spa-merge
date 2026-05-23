import type { BrainPromptKey, Thread, ThreadInput, ThreadType } from "../../types";
import type { ViewKey } from "../../app-types";

export const artifactViewKeys = ["followUps", "badcases", "goodcases", "ideas", "verifications", "gaps"] as const;

export type ArtifactViewKey = (typeof artifactViewKeys)[number];
export type ArtifactFieldKey = "description" | "problem" | "question" | "answer";
export type ArtifactFieldControl = "input" | "textarea";

export interface ArtifactFieldDefinition {
  key: ArtifactFieldKey;
  label: string;
  control: ArtifactFieldControl;
  grow?: boolean;
}

export interface ArtifactCompileSection {
  title: string;
  content: string;
}

export interface ArtifactValidationContext {
  selectedTopic: string;
}

export interface ArtifactModule {
  type: ThreadType;
  viewKey: ArtifactViewKey;
  knowledgeTag: string;
  compilePromptKey?: BrainPromptKey;
  compileMetaKey?: string;
  supportsCompile: boolean;
  requiresTopic: boolean;
  defaultCorrectionTarget: ThreadType;
  correctionTargets: ThreadType[];
  canSuggestVerification: boolean;
  emptyCompileMessage: string;
  defaultDraft: () => ThreadInput;
  createFields: ArtifactFieldDefinition[];
  detailFields: ArtifactFieldDefinition[];
  preview: (thread: Thread) => string;
  compileSections: (meta: Record<string, unknown>) => ArtifactCompileSection[];
  validate: (input: Pick<ThreadInput, "type" | "classification_tags">, context: ArtifactValidationContext) => string | undefined;
}

const artifactCorrectionTargets: ThreadType[] = ["follow_up", "badcase", "goodcase", "idea", "verification"];
const standardCreateFields: ArtifactFieldDefinition[] = [
  { key: "description", label: "Description", control: "textarea", grow: true },
  { key: "problem", label: "Problem analysis", control: "textarea", grow: true },
  { key: "question", label: "Question", control: "input" },
  { key: "answer", label: "Human Answer", control: "input" }
];
const standardDetailFields = standardCreateFields;

function buildDefaultDraft(type: ThreadType): ThreadInput {
  return {
    type,
    title: "",
    description: "",
    problem: "",
    question: "",
    answer: "",
    knowledge_tags: [type],
    classification_tags: []
  };
}

function noValidation(): string | undefined {
  return undefined;
}

function requireTopic(input: Pick<ThreadInput, "classification_tags">, context: ArtifactValidationContext): string | undefined {
  const selectedTopic = context.selectedTopic || input.classification_tags?.[0] || "";
  return selectedTopic ? undefined : "Verification must be assigned to an existing Topic before it can be saved.";
}

export const artifactModules: ArtifactModule[] = [
  {
    type: "follow_up",
    viewKey: "followUps",
    knowledgeTag: "follow_up",
    compilePromptKey: "follow_up_compile",
    compileMetaKey: "follow_up_compile",
    supportsCompile: true,
    requiresTopic: false,
    defaultCorrectionTarget: "idea",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: false,
    emptyCompileMessage: "Run AI Compile to structure this follow-up and prepare the next step.",
    defaultDraft: () => buildDefaultDraft("follow_up"),
    createFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "question", label: "Question", control: "input" },
      { key: "answer", label: "Next step", control: "input" }
    ],
    detailFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "question", label: "Question", control: "input" },
      { key: "answer", label: "Next step", control: "input" }
    ],
    preview: (thread) => thread.answer || thread.question || thread.description,
    compileSections: (meta) => readGenericCompileSections(meta, "follow_up_compile"),
    validate: noValidation
  },
  {
    type: "badcase",
    viewKey: "badcases",
    knowledgeTag: "badcase",
    compilePromptKey: "badcase_compile",
    compileMetaKey: "badcase_compile",
    supportsCompile: true,
    requiresTopic: false,
    defaultCorrectionTarget: "idea",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: true,
    emptyCompileMessage: "Run AI Compile to turn this badcase into structured problem analysis and lessons.",
    defaultDraft: () => buildDefaultDraft("badcase"),
    createFields: standardCreateFields,
    detailFields: standardDetailFields,
    preview: (thread) => thread.problem || thread.description,
    compileSections: (meta) => readGenericCompileSections(meta, "badcase_compile"),
    validate: noValidation
  },
  {
    type: "goodcase",
    viewKey: "goodcases",
    knowledgeTag: "goodcase",
    compilePromptKey: "goodcase_compile",
    compileMetaKey: "goodcase_compile",
    supportsCompile: true,
    requiresTopic: false,
    defaultCorrectionTarget: "idea",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: true,
    emptyCompileMessage: "Run AI Compile to extract the reusable pattern and constraints from this goodcase.",
    defaultDraft: () => buildDefaultDraft("goodcase"),
    createFields: standardCreateFields,
    detailFields: standardDetailFields,
    preview: (thread) => thread.problem || thread.description,
    compileSections: (meta) => readGenericCompileSections(meta, "goodcase_compile"),
    validate: noValidation
  },
  {
    type: "idea",
    viewKey: "ideas",
    knowledgeTag: "idea",
    compilePromptKey: "idea_compile",
    compileMetaKey: "idea_compile",
    supportsCompile: true,
    requiresTopic: false,
    defaultCorrectionTarget: "badcase",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: true,
    emptyCompileMessage: "Run Idea Compile to let SPA structure, polish, critique, suggest, and affirm this idea.",
    defaultDraft: () => buildDefaultDraft("idea"),
    createFields: standardCreateFields,
    detailFields: [],
    preview: (thread) => thread.problem || thread.description,
    compileSections: readIdeaCompileSections,
    validate: noValidation
  },
  {
    type: "verification",
    viewKey: "verifications",
    knowledgeTag: "verification",
    compilePromptKey: "verification_compile",
    compileMetaKey: "verification_compile",
    supportsCompile: true,
    requiresTopic: true,
    defaultCorrectionTarget: "idea",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: false,
    emptyCompileMessage: "Run AI Compile to structure this verification test into hypothesis, conditions, and success criteria.",
    defaultDraft: () => buildDefaultDraft("verification"),
    createFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "problem", label: "Hypothesis / problem", control: "textarea", grow: true },
      { key: "question", label: "Validation conditions", control: "input" },
      { key: "answer", label: "Human Answer", control: "input" }
    ],
    detailFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "problem", label: "Hypothesis / problem", control: "textarea", grow: true },
      { key: "question", label: "Validation conditions", control: "input" },
      { key: "answer", label: "Human Answer", control: "input" }
    ],
    preview: (thread) => thread.question || thread.problem || thread.description,
    compileSections: (meta) => readGenericCompileSections(meta, "verification_compile"),
    validate: requireTopic
  },
  {
    type: "gap",
    viewKey: "gaps",
    knowledgeTag: "gap",
    supportsCompile: false,
    requiresTopic: false,
    defaultCorrectionTarget: "idea",
    correctionTargets: artifactCorrectionTargets,
    canSuggestVerification: false,
    emptyCompileMessage: "",
    defaultDraft: () => buildDefaultDraft("gap"),
    createFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "question", label: "Question", control: "input" },
      { key: "answer", label: "Human Answer", control: "input" }
    ],
    detailFields: [
      { key: "description", label: "Description", control: "textarea", grow: true },
      { key: "question", label: "Question", control: "input" },
      { key: "answer", label: "Human Answer", control: "input" }
    ],
    preview: (thread) => thread.question || thread.description,
    compileSections: () => [],
    validate: noValidation
  }
];

const artifactModulesByType = new Map<ThreadType, ArtifactModule>(artifactModules.map((module) => [module.type, module]));
const artifactModulesByView = new Map<ArtifactViewKey, ArtifactModule>(artifactModules.map((module) => [module.viewKey, module]));

export function getArtifactModuleByType(type: ThreadType): ArtifactModule {
  const module = artifactModulesByType.get(type) ?? artifactModulesByType.get("idea");
  if (!module) {
    throw new Error(`artifact module not found: ${type}`);
  }
  return module;
}

export function getArtifactModuleByView(view: ViewKey): ArtifactModule | undefined {
  if (!artifactViewKeys.includes(view as ArtifactViewKey)) return undefined;
  return artifactModulesByView.get(view as ArtifactViewKey);
}

export function getArtifactModuleByCompileMetaKey(metaKey: string): ArtifactModule | undefined {
  return artifactModules.find((module) => module.compileMetaKey === metaKey);
}

export function artifactViewToThreadType(view: ViewKey): ThreadType | undefined {
  return getArtifactModuleByView(view)?.type;
}

export function threadTypeToArtifactView(type: ThreadType): ArtifactViewKey {
  return getArtifactModuleByType(type).viewKey;
}

export function threadPreviewText(thread: Thread): string {
  return getArtifactModuleByType(thread.type).preview(thread);
}

export function validateArtifactInput(input: Pick<ThreadInput, "type" | "classification_tags">, context: ArtifactValidationContext): string | undefined {
  return getArtifactModuleByType(input.type).validate(input, context);
}

function readGenericCompileSections(meta: Record<string, unknown>, metaKey: string): ArtifactCompileSection[] {
  const value = meta[metaKey];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const record = value as Record<string, unknown>;
  const hidden = new Set(["title", "source", "generated_at", "provider", "model", "reason", "raw_response"]);
  return Object.entries(record)
    .filter(([key, item]) => !hidden.has(key) && formatCompileValue(item).trim())
    .map(([key, item]) => ({ title: formatCompileKey(key), content: formatCompileValue(item) }));
}

function readIdeaCompileSections(meta: Record<string, unknown>): ArtifactCompileSection[] {
  const value = meta.idea_compile;
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const record = value as Record<string, unknown>;
  return [
    { title: "Image understanding", content: readCompileString(record.image_summary) },
    { title: "Structured reading", content: readCompileString(record.structured_reading) },
    { title: "Polished idea", content: readCompileString(record.polished_text) },
    { title: "Critique", content: readCompileString(record.critique) },
    { title: "Suggestions", content: readCompileString(record.suggestions) },
    { title: "Affirmations", content: readCompileString(record.affirmations) }
  ].filter((section) => section.content.trim());
}

function readCompileString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function formatCompileKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((part) => `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function formatCompileValue(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean).join("\n");
  return typeof value === "string" ? value : "";
}

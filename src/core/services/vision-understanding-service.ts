import type { BrainVisionProvider, Lead } from "../../shared/types";
import { brainVisionProviderTypes, leadCompileTargetTypes } from "../../shared/types";
import { runOpenAICompatibleChatCompletion } from "../brain";
import type { MemoryStore } from "../db";
import { describeLeadAssetForPrompt, readLeadImageDataUrl } from "./lead-image-data";

export interface VisionUnderstandingPacket {
  schema_version: "spa_vision_understanding.v1";
  source_modality: "image";
  visual_description: string;
  ocr_text: string[];
  ui_or_scene_type: string;
  visible_entities: string[];
  visible_evidence: string[];
  work_relevance: string;
  uncertainty: string[];
  recommended_target_hint: "follow_up" | "badcase" | "goodcase" | "idea" | "verification" | null;
}

export interface VisionUnderstandingSuccess extends VisionUnderstandingPacket {
  source: "llm";
  provider: BrainVisionProvider;
  model: string;
  raw_response: string;
  generated_at: string;
}

export type VisionUnderstandingResult =
  | { ok: true; understanding: VisionUnderstandingSuccess }
  | {
      ok: false;
      reason: "missing_vision_provider" | "missing_image_asset" | "invalid_vision_json" | "vision_provider_failed";
      provider?: BrainVisionProvider;
      model?: string;
      error?: string;
    };

export class VisionUnderstandingService {
  constructor(private readonly store: MemoryStore) {}

  async understandLeadImage(lead: Lead): Promise<VisionUnderstandingResult> {
    const imageDataUrl = readLeadImageDataUrl(lead);
    if (!imageDataUrl) {
      return { ok: false, reason: "missing_image_asset" };
    }

    const selected = this.selectVisionProvider();
    if (!selected.configured) {
      return { ok: false, reason: "missing_vision_provider", provider: selected.provider, error: selected.reason };
    }

    const config = this.store.getBrainVisionProviderConfig(selected.provider);
    try {
      const prompts = this.store.getBrainPrompts();
      const result = await runOpenAICompatibleChatCompletion(
        config,
        [
          { role: "system", content: prompts.prompts.vision_understanding.prompt },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: imageDataUrl } },
              { type: "text", text: buildVisionUserPrompt(lead) }
            ]
          }
        ],
        {
          timeoutMs: 140_000,
          maxTokens: config.max_tokens,
          responseFormat: "json_object",
          extraBody: config.provider === "siliconflow" ? { enable_thinking: false } : undefined
        }
      );

      const packet = parseVisionPacket(result.content);
      if (!packet) {
        return {
          ok: false,
          reason: "invalid_vision_json",
          provider: config.provider,
          model: result.model,
          error: result.content.slice(0, 600)
        };
      }

      return {
        ok: true,
        understanding: {
          ...packet,
          source: "llm",
          provider: config.provider,
          model: result.model,
          raw_response: result.content,
          generated_at: new Date().toISOString()
        }
      };
    } catch (error) {
      return {
        ok: false,
        reason: "vision_provider_failed",
        provider: config.provider,
        model: config.model,
        error: error instanceof Error ? error.message : "vision_provider_failed"
      };
    }
  }

  private selectVisionProvider(): { provider: BrainVisionProvider; configured: boolean; reason?: string } {
    const publicConfig = this.store.getBrainConfig();
    const provider =
      brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].enabled) ??
      brainVisionProviderTypes.find((item) => publicConfig.vision_providers[item].configured) ??
      "siliconflow";
    const config = this.store.getBrainVisionProviderConfig(provider);

    if (!config.enabled) return { provider, configured: false, reason: "provider_disabled" };
    if (!config.api_key.trim()) return { provider, configured: false, reason: "missing_api_key" };
    if (!config.base_url.trim()) return { provider, configured: false, reason: "missing_base_url" };
    if (!config.model.trim()) return { provider, configured: false, reason: "missing_model" };
    return { provider, configured: true };
  }
}

function buildVisionUserPrompt(lead: Lead): string {
  return [
    "Analyze this exact image for SPA work-memory capture.",
    `source: ${lead.source}`,
    `summary: ${lead.summary}`,
    `asset: ${describeLeadAssetForPrompt(lead)}`,
    `requested_target_type: ${typeof lead.meta.requested_target_type === "string" ? lead.meta.requested_target_type : "lead"}`,
    `placeholder_text: ${lead.raw_content}`
  ].join("\n");
}

function parseVisionPacket(content: string): VisionUnderstandingPacket | undefined {
  const parsed = parseJsonObject(content);
  if (!parsed) return undefined;
  const schemaVersion = readString(parsed, "schema_version");
  if (schemaVersion !== "spa_vision_understanding.v1") return undefined;

  return {
    schema_version: "spa_vision_understanding.v1",
    source_modality: "image",
    visual_description: readString(parsed, "visual_description"),
    ocr_text: readStringArray(parsed, "ocr_text"),
    ui_or_scene_type: readString(parsed, "ui_or_scene_type"),
    visible_entities: readStringArray(parsed, "visible_entities"),
    visible_evidence: readStringArray(parsed, "visible_evidence"),
    work_relevance: readString(parsed, "work_relevance"),
    uncertainty: readStringArray(parsed, "uncertainty"),
    recommended_target_hint: readTargetHint(parsed)
  };
}

function parseJsonObject(content: string): Record<string, unknown> | undefined {
  try {
    const parsed = JSON.parse(content);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function readString(object: Record<string, unknown>, key: string): string {
  const value = object[key];
  return typeof value === "string" ? value.trim() : "";
}

function readStringArray(object: Record<string, unknown>, key: string): string[] {
  const value = object[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
}

function readTargetHint(object: Record<string, unknown>): VisionUnderstandingPacket["recommended_target_hint"] {
  const value = object.recommended_target_hint;
  if (typeof value !== "string") return null;
  return leadCompileTargetTypes.includes(value as (typeof leadCompileTargetTypes)[number])
    ? (value as VisionUnderstandingPacket["recommended_target_hint"])
    : null;
}

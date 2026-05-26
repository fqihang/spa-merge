import { buildThreadInputFromLeanArtifact, normalizeLeanArtifactCard } from "../../shared/lean-artifacts";
import type { InboundRouteResult, Lead, Thread, ThreadInput, ThreadType } from "../../shared/types";
import type { MemoryStore } from "../db";
import { AiCompileService } from "./ai-compile-service";
import type { CompileThreadOptions } from "./ai-compile-service";
import { coreLogger, timedFields } from "../diagnostics";

export type LeadArtifactProcessResult = ReturnType<MemoryStore["processLead"]> & { threads: Thread[] };

export class ArtifactService {
  constructor(
    private readonly store: MemoryStore,
    private readonly aiCompile = new AiCompileService(store)
  ) {}

  async autoProcessLeadIfEnabled(lead: Lead): Promise<Lead> {
    if (!this.store.getProductSettings().auto_compile_new_leads) {
      coreLogger.info("artifact", "lead.auto_compile.skipped", {
        lead_id: lead.id,
        reason: "disabled"
      });
      return lead;
    }

    const result = await this.processLead(lead.id);
    return this.store.getLead(lead.id) ?? result.lead;
  }

  async autoProcessInboundRouteIfEnabled(routed: InboundRouteResult): Promise<InboundRouteResult> {
    if (!routed.lead) return routed;
    return {
      ...routed,
      lead: await this.autoProcessLeadIfEnabled(routed.lead)
    };
  }

  async processLead(leadId: string): Promise<LeadArtifactProcessResult> {
    const startedAt = Date.now();
    coreLogger.info("artifact", "lead.process.start", { lead_id: leadId });
    try {
      const preparedLead = await this.aiCompile.prepareLeadDistributionCompile(leadId);
      if (hasRetryableCompileFailure(preparedLead)) {
        const failedLead = preparedLead ?? this.store.getLead(leadId);
        if (!failedLead) throw new Error(`lead not found: ${leadId}`);
        coreLogger.warn(
          "artifact",
          "lead.process.skipped_retryable_compile_failure",
          timedFields(startedAt, { lead_id: leadId })
        );
        return { lead: failedLead, threads: [], entries: [] };
      }

      const leanArtifact = readPreparedLeanArtifact(preparedLead);
      if (leanArtifact) {
        const existingThreads = this.store.listThreads({ lead_id: leadId, limit: 100 }).filter((thread) => thread.status !== "archived");
        const thread =
          existingThreads.find((candidate) => candidate.type === leanArtifact.type) ??
          this.store.createThread({
            ...buildThreadInputFromLeanArtifact(leanArtifact, leadId),
            knowledge_tags: [...(preparedLead?.knowledge_tags ?? []), leanArtifact.type],
            classification_tags: leanArtifact.topic_names
          });
        const enriched = await this.aiCompile.compileThreadForType(thread.id, {
          updateTitle: this.aiCompile.isImageLead(preparedLead) || this.aiCompile.isGenericThreadTitle(thread.title)
        });
        const compile = preparedLead?.meta?.lead_distribution_compile as Record<string, unknown> | undefined;
        const withTrace = this.store.updateThread(enriched.id, {
          meta: {
            ...enriched.meta,
            lean_artifact: leanArtifact,
            compile_trace: compile?.compile_trace,
            generated_from: "lead_process",
            proposal_reason: leanArtifact.reason ?? compile?.reason ?? "lead_distribution_compile"
          }
        });
        const updatedLead = this.store.updateLead(leadId, {
          status: "materialized",
          knowledge_tags: [...(preparedLead?.knowledge_tags ?? []), leanArtifact.type]
        });
        coreLogger.info(
          "artifact",
          "lead.process.complete",
          timedFields(startedAt, {
            lead_id: leadId,
            thread_count: 1,
            target_type: leanArtifact.type
          })
        );
        return { lead: updatedLead, threads: [withTrace], entries: [] };
      }

      const result = this.store.processLead(leadId);
      const enrichedThreads: Thread[] = [];
      for (const thread of result.threads) {
        enrichedThreads.push(
          await this.aiCompile.compileThreadForType(thread.id, {
            updateTitle: this.aiCompile.isImageLead(preparedLead ?? result.lead) || this.aiCompile.isGenericThreadTitle(thread.title)
          })
        );
      }
      coreLogger.info(
        "artifact",
        "lead.process.complete",
        timedFields(startedAt, {
          lead_id: leadId,
          thread_count: enrichedThreads.length,
          target_type: preparedLead?.meta?.requested_target_type as string | undefined
        })
      );
      return { ...result, threads: enrichedThreads };
    } catch (error) {
      coreLogger.error("artifact", "lead.process.failed", timedFields(startedAt, { lead_id: leadId }), error);
      throw error;
    }
  }

  compileArtifact(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    return this.aiCompile.compileThreadForType(threadId, options);
  }

  buildConversionDraft(threadId: string, targetType: ThreadType, instruction: string): Promise<ThreadInput> {
    return this.aiCompile.buildThreadConversionDraft(threadId, targetType, instruction);
  }
}

function hasRetryableCompileFailure(lead: Lead | undefined): boolean {
  const failure = lead?.meta?.compile_failed;
  return Boolean(failure && typeof failure === "object" && (failure as Record<string, unknown>).retryable === true);
}

function readPreparedLeanArtifact(lead: Lead | undefined) {
  const compile = lead?.meta?.lead_distribution_compile;
  if (!compile || typeof compile !== "object") return undefined;
  return normalizeLeanArtifactCard((compile as Record<string, unknown>).lean_artifact, lead?.meta?.requested_target_type as ThreadType | undefined);
}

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

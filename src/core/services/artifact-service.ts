import type { InboundRouteResult, Lead, Thread, ThreadInput, ThreadType } from "../../shared/types";
import type { MemoryStore } from "../db";
import { AiCompileService } from "./ai-compile-service";
import type { CompileThreadOptions } from "./ai-compile-service";

export type LeadArtifactProcessResult = ReturnType<MemoryStore["processLead"]> & { threads: Thread[] };

export class ArtifactService {
  constructor(
    private readonly store: MemoryStore,
    private readonly aiCompile = new AiCompileService(store)
  ) {}

  async autoProcessLeadIfEnabled(lead: Lead): Promise<Lead> {
    if (!this.store.getProductSettings().auto_compile_new_leads) {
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
    return { ...result, threads: enrichedThreads };
  }

  compileArtifact(threadId: string, options: CompileThreadOptions = {}): Promise<Thread> {
    return this.aiCompile.compileThreadForType(threadId, options);
  }

  buildConversionDraft(threadId: string, targetType: ThreadType, instruction: string): Promise<ThreadInput> {
    return this.aiCompile.buildThreadConversionDraft(threadId, targetType, instruction);
  }
}

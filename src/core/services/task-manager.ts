import type { TaskJob, TaskJobFilters, TaskJobInput } from "../../shared/types";
import type { MemoryStore } from "../db";

export type TaskHandler<T = unknown> = (job: TaskJob) => Promise<T> | T;

export class TaskManager {
  private readonly handlers = new Map<string, TaskHandler>();

  constructor(private readonly store: MemoryStore) {}

  register(type: string, handler: TaskHandler): void {
    const normalized = type.trim();
    if (!normalized) {
      throw new Error("task handler type is required");
    }
    this.handlers.set(normalized, handler);
  }

  enqueue(input: TaskJobInput): TaskJob {
    return this.store.createTaskJob(input);
  }

  get(id: string): TaskJob | undefined {
    return this.store.getTaskJob(id);
  }

  list(filters: TaskJobFilters = {}): TaskJob[] {
    return this.store.listTaskJobs(filters);
  }

  cancel(id: string): TaskJob {
    const job = this.store.getTaskJob(id);
    if (!job) {
      throw new Error(`task job not found: ${id}`);
    }
    if (job.status === "succeeded" || job.status === "failed" || job.status === "cancelled") {
      return job;
    }
    return this.store.updateTaskJob(id, {
      status: "cancelled",
      completed_at: new Date().toISOString(),
      error: "cancelled_by_user"
    });
  }

  async runNow<T = unknown>(input: TaskJobInput, handler?: TaskHandler<T>): Promise<{ job: TaskJob; result?: T }> {
    const job = this.enqueue(input);
    return this.runJob<T>(job.id, handler);
  }

  async runJob<T = unknown>(id: string, handlerOverride?: TaskHandler<T>): Promise<{ job: TaskJob; result?: T }> {
    const queued = this.store.getTaskJob(id);
    if (!queued) {
      throw new Error(`task job not found: ${id}`);
    }
    if (queued.status === "cancelled") {
      return { job: queued };
    }

    const handler = (handlerOverride ?? this.handlers.get(queued.type)) as TaskHandler<T> | undefined;
    if (!handler) {
      const failed = this.store.updateTaskJob(id, {
        status: "failed",
        error: `missing_task_handler:${queued.type}`,
        completed_at: new Date().toISOString()
      });
      return { job: failed };
    }

    this.store.updateTaskJob(id, {
      status: "running",
      started_at: new Date().toISOString(),
      completed_at: null,
      error: "",
      attempts: queued.attempts + 1,
      progress: { stage: "running" }
    });

    try {
      const result = await handler(this.store.getTaskJob(id) ?? queued);
      const completed = this.store.updateTaskJob(id, {
        status: "succeeded",
        result: normalizeTaskResult(result),
        progress: { stage: "completed" },
        completed_at: new Date().toISOString(),
        error: ""
      });
      return { job: completed, result };
    } catch (error) {
      const failed = this.store.updateTaskJob(id, {
        status: "failed",
        progress: { stage: "failed" },
        error: normalizeError(error),
        completed_at: new Date().toISOString()
      });
      return { job: failed };
    }
  }
}

function normalizeTaskResult(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return value === undefined ? {} : { value };
}

function normalizeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

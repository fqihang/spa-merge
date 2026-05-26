import type { TaskJob, TaskJobFilters, TaskJobInput } from "../../shared/types";
import type { MemoryStore } from "../db";

export type TaskHandler<T = unknown> = (job: TaskJob) => Promise<T> | T;

export class TaskManager {
  private readonly handlers = new Map<string, TaskHandler>();

  constructor(private readonly store: MemoryStore) {
    this.recoverInterruptedJobs();
  }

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

  async runSingleFlight<T = unknown>(
    input: TaskJobInput,
    lockKey: string,
    handler?: TaskHandler<T>
  ): Promise<{ job: TaskJob; result?: T | Record<string, unknown> }> {
    const normalizedLockKey = lockKey.trim();
    if (!normalizedLockKey) {
      return this.runNow<T>(input, handler);
    }

    const active = this.findActiveByLockKey(normalizedLockKey);
    if (active) {
      const error = `task_conflict_active:${normalizedLockKey}`;
      const job = this.enqueue({
        ...input,
        payload: {
          ...(input.payload ?? {}),
          lock_key: normalizedLockKey,
          conflict_active_job_id: active.id
        },
        max_attempts: 1
      });
      const failed = this.store.updateTaskJob(job.id, {
        status: "failed",
        result: {
          ok: false,
          skipped: true,
          conflict: true,
          active_job_id: active.id,
          error
        },
        progress: { stage: "skipped" },
        error,
        completed_at: new Date().toISOString()
      });
      return { job: failed, result: failed.result };
    }

    return this.runNow<T>(
      {
        ...input,
        payload: {
          ...(input.payload ?? {}),
          lock_key: normalizedLockKey
        }
      },
      handler
    );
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
      const normalizedResult = normalizeTaskResult(result);
      const resultFailed = normalizedResult.ok === false;
      const completed = this.store.updateTaskJob(id, {
        status: resultFailed ? "failed" : "succeeded",
        result: normalizedResult,
        progress: { stage: resultFailed ? "failed" : "completed" },
        completed_at: new Date().toISOString(),
        error: resultFailed ? readTaskResultError(normalizedResult) : ""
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

  private recoverInterruptedJobs(): void {
    for (const job of this.store.listTaskJobs({ status: "running", limit: 500 })) {
      this.store.updateTaskJob(job.id, {
        status: "failed",
        progress: { stage: "interrupted" },
        error: job.error ?? "task_interrupted_by_restart",
        completed_at: new Date().toISOString()
      });
    }
  }

  private findActiveByLockKey(lockKey: string): TaskJob | undefined {
    return this.store.listTaskJobs({ status: "running", limit: 500 }).find((job) => job.payload.lock_key === lockKey);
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

function readTaskResultError(result: Record<string, unknown>): string {
  return typeof result.error === "string" && result.error.trim() ? result.error.trim() : "task_result_not_ok";
}

import type { Task, TaskDTO, TaskPage, TaskListDTO, TaskStatus } from "@/lib/types/task";

export class ContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContractError";
  }
}

function parseDate(value: string, field: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ContractError(`Invalid ${field} timestamp: ${value}`);
  }
  return date;
}

function parseStatus(value: string): TaskStatus {
  if (value === "pending" || value === "completed") return value;
  throw new ContractError(`Unknown task status: ${value}`);
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new ContractError(`Expected ${field} to be a string`);
  }
  return value;
}

/**
 * PATTERN: Adapter — translates the transport DTO (ISO strings) into the
 * domain Task (Date objects) so components never deal with wire formats.
 */
export function toTask(dto: TaskDTO): Task {
  if (!dto || typeof dto !== "object") throw new ContractError("Task payload must be an object");
  const id = assertString(dto.id, "id");
  if (!id) throw new ContractError("Task id is required");
  return {
    id,
    title: assertString(dto.title, "title"),
    description: typeof dto.description === "string" ? dto.description : "",
    status: parseStatus(dto.status),
    createdAt: parseDate(assertString(dto.createdAt, "createdAt"), "createdAt"),
    completedAt: dto.completedAt ? parseDate(dto.completedAt, "completedAt") : null,
  };
}

export function toTaskPage(dto: TaskListDTO): TaskPage {
  if (!dto || !Array.isArray(dto.items)) {
    throw new ContractError("Task list payload must contain an items array");
  }
  return {
    items: dto.items.map(toTask),
    nextCursor: typeof dto.nextCursor === "string" ? dto.nextCursor : null,
    hasMore: Boolean(dto.hasMore),
  };
}

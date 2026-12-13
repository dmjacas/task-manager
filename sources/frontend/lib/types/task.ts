/** Domain types. Dates are real Date objects; the adapter owns conversion. */
export type TaskStatus = "pending" | "completed";

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  createdAt: Date;
  completedAt: Date | null;
}

export interface TaskPage {
  items: Task[];
  nextCursor: string | null;
  hasMore: boolean;
}

/** Counters over every task of the user, computed by the backend (not the loaded pages). */
export interface TaskStats {
  total: number;
  pending: number;
  completed: number;
}

export interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}

export interface CreateTaskInput {
  title: string;
  description: string;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
}

export interface TaskListDTO {
  items: TaskDTO[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface MeDTO {
  id: string;
  name: string;
  email: string;
  picture: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: FieldError[];
}

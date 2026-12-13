/**
 * Bonus N8: a minimal GraphQL surface over the same TaskFacade used by REST.
 * Field names and enum values mirror `oas/openapi.yaml`, so a client can move
 * between both transports without remapping `status` or timestamps.
 */
export const schema = /* GraphQL */ `
  """Authenticated user, taken from the verified Firebase ID token."""
  type User {
    id: ID!
    email: String!
    name: String!
    picture: String
  }

  """Lifecycle state; values match the REST contract."""
  enum TaskStatus {
    pending
    completed
  }

  """A task owned by the authenticated user."""
  type Task {
    id: ID!
    title: String!
    description: String!
    status: TaskStatus!
    """ISO-8601 UTC timestamp."""
    createdAt: String!
    """ISO-8601 UTC timestamp, or null while the task is pending."""
    completedAt: String
  }

  """One keyset page; hasMore is authoritative."""
  type TaskPage {
    items: [Task!]!
    nextCursor: String
    hasMore: Boolean!
  }

  type Query {
    """Profile of the caller (cached in the facade for a short TTL)."""
    me: User!
    """Same pagination rules as GET /api/v1/tasks: limit 1-50, opaque cursor."""
    tasks(cursor: String, limit: Int = 10): TaskPage!
    """A single task; returns an error with status 404 when it is not owned."""
    task(id: ID!): Task
  }
`;

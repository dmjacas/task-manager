// Package repository defines persistence ports for the Task aggregate.
package repository

import (
	"context"

	"github.com/dmjacas/task-manager/service-go/internal/domain"
	"github.com/dmjacas/task-manager/service-go/internal/pagination"
)

// UpdateInput carries an optional partial update. Nil means "do not change".
type UpdateInput struct {
	Title       *string
	Description *string
}

// TaskRepository is the persistence port.
// PATTERN: Repository — domain and handlers depend on this interface, not Firestore.
type TaskRepository interface {
	List(ctx context.Context, userID string, limit int, cursor *pagination.Cursor) (items []domain.Task, nextCursor string, hasMore bool, err error)
	Get(ctx context.Context, userID, taskID string) (domain.Task, error)
	Create(ctx context.Context, task domain.Task) (domain.Task, error)
	Update(ctx context.Context, userID, taskID string, in UpdateInput) (domain.Task, error)
	Complete(ctx context.Context, userID, taskID string) (domain.Task, error)
	Delete(ctx context.Context, userID, taskID string) error
	// Stats counts every task of the user, independent of pagination.
	Stats(ctx context.Context, userID string) (domain.Stats, error)
}

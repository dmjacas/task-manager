package repository

import (
	"context"
	"errors"
	"time"

	"cloud.google.com/go/firestore"
	firestorepb "cloud.google.com/go/firestore/apiv1/firestorepb"
	"github.com/dmjacas/task-manager/service-go/internal/domain"
	"github.com/dmjacas/task-manager/service-go/internal/pagination"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const tasksCollection = "tasks"

// FirestoreTaskRepository adapts the Task repo to Firestore Native.
// PATTERN: Repository (adapter) — Firestore specifics stay in this file.
// PATTERN: Strategy — keyset pagination comes from pagination.KeysetStrategy.
type FirestoreTaskRepository struct {
	client *firestore.Client
	cursor pagination.Strategy
}

// NewFirestore builds the repository.
func NewFirestore(client *firestore.Client) *FirestoreTaskRepository {
	return &FirestoreTaskRepository{client: client, cursor: pagination.NewKeyset()}
}

func (r *FirestoreTaskRepository) tasks() *firestore.CollectionRef {
	return r.client.Collection(tasksCollection)
}

func (r *FirestoreTaskRepository) List(ctx context.Context, userID string, limit int, cursor *pagination.Cursor) ([]domain.Task, string, bool, error) {
	q := r.tasks().
		Where("userId", "==", userID).
		OrderBy("createdAt", firestore.Desc).
		OrderBy(firestore.DocumentID, firestore.Desc).
		Limit(limit + 1)

	if cursor != nil {
		q = q.StartAfter(cursor.CreatedAt, r.tasks().Doc(cursor.ID))
	}

	docs, err := q.Documents(ctx).GetAll()
	if err != nil {
		return nil, "", false, err
	}

	hasMore := len(docs) > limit
	if hasMore {
		docs = docs[:limit]
	}
	items := make([]domain.Task, 0, len(docs))
	for _, doc := range docs {
		var t domain.Task
		if err := doc.DataTo(&t); err != nil {
			return nil, "", false, err
		}
		items = append(items, t)
	}

	next := ""
	if hasMore && len(items) > 0 {
		last := items[len(items)-1]
		next = r.cursor.Encode(pagination.Cursor{CreatedAt: last.CreatedAt, ID: last.ID})
	}
	return items, next, hasMore, nil
}

func (r *FirestoreTaskRepository) Get(ctx context.Context, userID, taskID string) (domain.Task, error) {
	doc, err := r.tasks().Doc(taskID).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return domain.Task{}, domain.ErrNotFound
		}
		return domain.Task{}, err
	}
	var t domain.Task
	if err := doc.DataTo(&t); err != nil {
		return domain.Task{}, err
	}
	if t.UserID != userID {
		return domain.Task{}, domain.ErrNotFound
	}
	return t, nil
}

func (r *FirestoreTaskRepository) Create(ctx context.Context, task domain.Task) (domain.Task, error) {
	if task.CreatedAt.IsZero() {
		task.CreatedAt = domain.StoredTime(time.Now())
	}
	if _, err := r.tasks().Doc(task.ID).Set(ctx, task); err != nil {
		return domain.Task{}, err
	}
	return task, nil
}

func (r *FirestoreTaskRepository) Update(ctx context.Context, userID, taskID string, in UpdateInput) (domain.Task, error) {
	var out domain.Task
	err := r.client.RunTransaction(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		doc, err := tx.Get(r.tasks().Doc(taskID))
		if err != nil {
			if status.Code(err) == codes.NotFound {
				return domain.ErrNotFound
			}
			return err
		}
		var t domain.Task
		if err := doc.DataTo(&t); err != nil {
			return err
		}
		if t.UserID != userID {
			return domain.ErrNotFound
		}
		updates := make([]firestore.Update, 0, 2)
		if in.Title != nil {
			t.Title = *in.Title
			updates = append(updates, firestore.Update{Path: "title", Value: *in.Title})
		}
		if in.Description != nil {
			t.Description = *in.Description
			updates = append(updates, firestore.Update{Path: "description", Value: *in.Description})
		}
		if len(updates) > 0 {
			if err := tx.Update(r.tasks().Doc(taskID), updates); err != nil {
				return err
			}
		}
		out = t
		return nil
	})
	return out, err
}

func (r *FirestoreTaskRepository) Complete(ctx context.Context, userID, taskID string) (domain.Task, error) {
	var out domain.Task
	err := r.client.RunTransaction(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		doc, err := tx.Get(r.tasks().Doc(taskID))
		if err != nil {
			if status.Code(err) == codes.NotFound {
				return domain.ErrNotFound
			}
			return err
		}
		var t domain.Task
		if err := doc.DataTo(&t); err != nil {
			return err
		}
		if t.UserID != userID {
			return domain.ErrNotFound
		}
		if t.Complete(time.Now().UTC()) {
			if err := tx.Update(r.tasks().Doc(taskID), []firestore.Update{
				{Path: "status", Value: t.Status},
				{Path: "completedAt", Value: t.CompletedAt},
			}); err != nil {
				return err
			}
		}
		out = t
		return nil
	})
	return out, err
}

func (r *FirestoreTaskRepository) Delete(ctx context.Context, userID, taskID string) error {
	return r.client.RunTransaction(ctx, func(ctx context.Context, tx *firestore.Transaction) error {
		doc, err := tx.Get(r.tasks().Doc(taskID))
		if err != nil {
			if status.Code(err) == codes.NotFound {
				return domain.ErrNotFound
			}
			return err
		}
		var t domain.Task
		if err := doc.DataTo(&t); err != nil {
			return err
		}
		if t.UserID != userID {
			return domain.ErrNotFound
		}
		return tx.Delete(r.tasks().Doc(taskID))
	})
}

// IsNotFound is a small helper for callers that need to classify errors.
func IsNotFound(err error) bool {
	return errors.Is(err, domain.ErrNotFound)
}

// Stats uses Firestore COUNT aggregations (billed per 1000 index entries,
// no documents read). Equality filters on userId+status need no composite index.
func (r *FirestoreTaskRepository) Stats(ctx context.Context, userID string) (domain.Stats, error) {
	count := func(q firestore.Query) (int, error) {
		res, err := q.NewAggregationQuery().WithCount("n").Get(ctx)
		if err != nil {
			return 0, err
		}
		v, ok := res["n"].(*firestorepb.Value)
		if !ok {
			return 0, errors.New("firestore: unexpected count result")
		}
		return int(v.GetIntegerValue()), nil
	}
	mine := r.tasks().Where("userId", "==", userID)
	total, err := count(mine)
	if err != nil {
		return domain.Stats{}, err
	}
	completed, err := count(mine.Where("status", "==", string(domain.StatusCompleted)))
	if err != nil {
		return domain.Stats{}, err
	}
	return domain.Stats{Total: total, Pending: total - completed, Completed: completed}, nil
}

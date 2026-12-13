package repository_test

import (
	"context"
	"errors"
	"os"
	"testing"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/dmjacas/task-manager/service-go/internal/domain"
	"github.com/dmjacas/task-manager/service-go/internal/pagination"
	"github.com/dmjacas/task-manager/service-go/internal/repository"
	"github.com/oklog/ulid/v2"
)

// Both adapters must honour the same port: order and tie-break, ownership
// (foreign task = ErrNotFound) and idempotent Complete.
func TestRepositoryContract(t *testing.T) {
	adapters := map[string]func(t *testing.T) repository.TaskRepository{
		"memory": func(*testing.T) repository.TaskRepository { return repository.NewMemory() },
	}
	if os.Getenv("FIRESTORE_EMULATOR_HOST") != "" {
		adapters["firestore-emulator"] = func(t *testing.T) repository.TaskRepository {
			project := os.Getenv("FIRESTORE_PROJECT_ID")
			if project == "" {
				project = "demo-contract"
			}
			client, err := firestore.NewClient(context.Background(), project)
			if err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { _ = client.Close() })
			return repository.NewFirestore(client)
		}
	}
	for name, build := range adapters {
		t.Run(name, func(t *testing.T) { runContract(t, build(t)) })
	}
}

func runContract(t *testing.T, repo repository.TaskRepository) {
	ctx := context.Background()
	owner, other := "contract-"+ulid.Make().String(), "contract-other-"+ulid.Make().String()
	base := domain.StoredTime(time.Date(2026, 12, 13, 12, 0, 0, 0, time.UTC))

	// Two tasks share createdAt to exercise the id DESC tie-break.
	var ids []string
	for i, at := range []time.Time{base, base.Add(time.Second), base.Add(time.Second)} {
		task := domain.Task{ID: ulid.Make().String(), UserID: owner, Title: "t", Status: domain.StatusPending, CreatedAt: at}
		if _, err := repo.Create(ctx, task); err != nil {
			t.Fatalf("create %d: %v", i, err)
		}
		ids = append(ids, task.ID)
	}
	t.Cleanup(func() {
		for _, id := range ids {
			_ = repo.Delete(ctx, owner, id)
		}
	})

	page, next, hasMore, err := repo.List(ctx, owner, 2, nil)
	if err != nil || len(page) != 2 || !hasMore || next == "" {
		t.Fatalf("page 1: %v %d %v %q", err, len(page), hasMore, next)
	}
	if page[0].ID != ids[2] || page[1].ID != ids[1] {
		t.Fatalf("expected createdAt DESC, id DESC; got %s,%s", page[0].ID, page[1].ID)
	}
	cursor, err := pagination.NewKeyset().Decode(next)
	if err != nil {
		t.Fatal(err)
	}
	page, next, hasMore, err = repo.List(ctx, owner, 2, &cursor)
	if err != nil || len(page) != 1 || page[0].ID != ids[0] || hasMore || next != "" {
		t.Fatalf("page 2: %v %+v %v %q", err, page, hasMore, next)
	}

	title := "hack"
	if _, err := repo.Get(ctx, other, ids[0]); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("foreign Get: %v", err)
	}
	if _, err := repo.Update(ctx, other, ids[0], repository.UpdateInput{Title: &title}); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("foreign Update: %v", err)
	}
	if _, err := repo.Complete(ctx, other, ids[0]); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("foreign Complete: %v", err)
	}
	if err := repo.Delete(ctx, other, ids[0]); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("foreign Delete: %v", err)
	}
	if list, _, _, _ := repo.List(ctx, other, 10, nil); len(list) != 0 {
		t.Fatalf("foreign List leaked %d tasks", len(list))
	}

	if s, err := repo.Stats(ctx, owner); err != nil || s != (domain.Stats{Total: 3, Pending: 3}) {
		t.Fatalf("stats before complete: %v %+v", err, s)
	}
	if s, err := repo.Stats(ctx, other); err != nil || s != (domain.Stats{}) {
		t.Fatalf("foreign stats leaked: %v %+v", err, s)
	}

	first, err := repo.Complete(ctx, owner, ids[0])
	if err != nil || first.Status != domain.StatusCompleted || first.CompletedAt == nil {
		t.Fatalf("complete: %v %+v", err, first)
	}
	again, err := repo.Complete(ctx, owner, ids[0])
	if err != nil || !again.CompletedAt.Equal(*first.CompletedAt) {
		t.Fatalf("complete must be idempotent: %v %+v vs %+v", err, again.CompletedAt, first.CompletedAt)
	}
	if s, err := repo.Stats(ctx, owner); err != nil || s != (domain.Stats{Total: 3, Pending: 2, Completed: 1}) {
		t.Fatalf("stats after complete: %v %+v", err, s)
	}
	if err := repo.Delete(ctx, owner, ids[0]); err != nil {
		t.Fatal(err)
	}
	if s, err := repo.Stats(ctx, owner); err != nil || s != (domain.Stats{Total: 2, Pending: 2}) {
		t.Fatalf("stats after delete: %v %+v", err, s)
	}
	if _, err := repo.Get(ctx, owner, ids[0]); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("Get after Delete: %v", err)
	}
}

package repository

import (
	"context"
	"sort"
	"sync"
	"time"

	"github.com/dmjacas/task-manager/service-go/internal/domain"
	"github.com/dmjacas/task-manager/service-go/internal/pagination"
)

// MemoryTaskRepository is the in-memory adapter used by unit tests and the
// local demo when Firestore is not available.
// PATTERN: Repository (adapter) — same port, swappable storage for tests.
type MemoryTaskRepository struct {
	mu    sync.RWMutex
	tasks map[string]domain.Task
	now   func() time.Time
}

// NewMemory builds an empty repository. now can be overridden in tests.
func NewMemory() *MemoryTaskRepository {
	return &MemoryTaskRepository{
		tasks: make(map[string]domain.Task),
		now:   func() time.Time { return time.Now().UTC() },
	}
}

// SetClock allows deterministic tests.
func (m *MemoryTaskRepository) SetClock(now func() time.Time) { m.now = now }

func (m *MemoryTaskRepository) List(_ context.Context, userID string, limit int, cursor *pagination.Cursor) ([]domain.Task, string, bool, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	all := make([]domain.Task, 0, len(m.tasks))
	for _, t := range m.tasks {
		if t.UserID != userID {
			continue
		}
		if cursor != nil {
			// Descending keyset: keep rows strictly older than the cursor.
			if t.CreatedAt.After(cursor.CreatedAt) ||
				(t.CreatedAt.Equal(cursor.CreatedAt) && t.ID >= cursor.ID) {
				continue
			}
		}
		all = append(all, t)
	}
	sort.Slice(all, func(i, j int) bool {
		if all[i].CreatedAt.Equal(all[j].CreatedAt) {
			return all[i].ID > all[j].ID
		}
		return all[i].CreatedAt.After(all[j].CreatedAt)
	})

	hasMore := len(all) > limit
	if hasMore {
		all = all[:limit]
	}
	next := ""
	if hasMore && len(all) > 0 {
		last := all[len(all)-1]
		s := pagination.NewKeyset()
		next = s.Encode(pagination.Cursor{CreatedAt: last.CreatedAt, ID: last.ID})
	}
	return all, next, hasMore, nil
}

func (m *MemoryTaskRepository) Get(_ context.Context, userID, taskID string) (domain.Task, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	t, ok := m.tasks[taskID]
	if !ok || t.UserID != userID {
		return domain.Task{}, domain.ErrNotFound
	}
	return t, nil
}

func (m *MemoryTaskRepository) Create(_ context.Context, task domain.Task) (domain.Task, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if task.CreatedAt.IsZero() {
		task.CreatedAt = m.now()
	}
	m.tasks[task.ID] = task
	return task, nil
}

func (m *MemoryTaskRepository) Update(_ context.Context, userID, taskID string, in UpdateInput) (domain.Task, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	t, ok := m.tasks[taskID]
	if !ok || t.UserID != userID {
		return domain.Task{}, domain.ErrNotFound
	}
	if in.Title != nil {
		t.Title = *in.Title
	}
	if in.Description != nil {
		t.Description = *in.Description
	}
	m.tasks[taskID] = t
	return t, nil
}

func (m *MemoryTaskRepository) Complete(_ context.Context, userID, taskID string) (domain.Task, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	t, ok := m.tasks[taskID]
	if !ok || t.UserID != userID {
		return domain.Task{}, domain.ErrNotFound
	}
	if t.Complete(m.now()) {
		m.tasks[taskID] = t
	}
	return t, nil
}

func (m *MemoryTaskRepository) Delete(_ context.Context, userID, taskID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	t, ok := m.tasks[taskID]
	if !ok || t.UserID != userID {
		return domain.ErrNotFound
	}
	delete(m.tasks, taskID)
	return nil
}

func (m *MemoryTaskRepository) Stats(_ context.Context, userID string) (domain.Stats, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var s domain.Stats
	for _, t := range m.tasks {
		if t.UserID != userID {
			continue
		}
		if t.Status == domain.StatusCompleted {
			s.Completed++
		} else {
			s.Pending++
		}
	}
	s.Total = s.Pending + s.Completed
	return s, nil
}

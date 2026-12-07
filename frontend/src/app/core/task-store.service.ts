import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, tap } from 'rxjs';
import { TaskApiService } from './task-api.service';
import { TaskSocketService } from './task-socket.service';
import { Task, TaskInput, TaskStatus } from './task.model';

@Injectable({ providedIn: 'root' })
export class TaskStore {
  private readonly api = inject(TaskApiService);
  private readonly socket = inject(TaskSocketService);

  private readonly _tasks = signal<Task[]>([]);
  readonly tasks = this._tasks.asReadonly();
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly connected = this.socket.connected;

  readonly byStatus = computed(() => {
    const groups: Record<TaskStatus, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
    for (const task of this._tasks()) groups[task.status].push(task);
    return groups;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.socket.created$.pipe(takeUntilDestroyed(destroyRef)).subscribe((t) => this.upsert(t));
    this.socket.updated$.pipe(takeUntilDestroyed(destroyRef)).subscribe((t) => this.upsert(t));
    this.socket.deleted$.pipe(takeUntilDestroyed(destroyRef)).subscribe(({ id }) => this.removeLocal(id));
    this.socket.connect$.pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.load());
  }

  load(): void {
    this.api.list().subscribe({
      next: (tasks) => {
        this._tasks.set(tasks);
        this.loading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Failed to load tasks.');
      },
    });
  }

  create(input: TaskInput): Observable<Task> {
    return this.api.create(input).pipe(tap((t) => this.upsert(t)));
  }

  update(id: string, changes: Partial<TaskInput>): Observable<Task> {
    return this.api.update(id, changes).pipe(tap((t) => this.upsert(t)));
  }

  moveTo(task: Task, status: TaskStatus): void {
    if (task.status === status) return;
    const previous = task;
    this.upsert({ ...task, status });
    this.api.update(task.id, { status }).subscribe({
      next: (t) => this.upsert(t),
      error: () => {
        this.upsert(previous);
        this.error.set('Failed to move the task.');
      },
    });
  }

  remove(id: string): Observable<void> {
    return this.api.remove(id).pipe(tap(() => this.removeLocal(id)));
  }

  private upsert(task: Task): void {
    this._tasks.update((tasks) => {
      const index = tasks.findIndex((t) => t.id === task.id);
      if (index === -1) return [...tasks, task];
      if (tasks[index].updatedAt > task.updatedAt) return tasks;
      const copy = [...tasks];
      copy[index] = task;
      return copy;
    });
  }

  private removeLocal(id: string): void {
    this._tasks.update((tasks) => tasks.filter((t) => t.id !== id));
  }
}

import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ConfirmDialogComponent } from './components/confirm-dialog/confirm-dialog.component';
import { TaskCardComponent } from './components/task-card/task-card.component';
import { TaskDialogComponent } from './components/task-dialog/task-dialog.component';
import { TaskStore } from './core/task-store.service';
import { TASK_STATUSES, Task, TaskInput, TaskStatus } from './core/task.model';

type DialogState = { mode: 'create'; status: TaskStatus } | { mode: 'edit'; task: Task };

@Component({
  selector: 'app-root',
  imports: [
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    TaskCardComponent,
    TaskDialogComponent,
    ConfirmDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  protected readonly store = inject(TaskStore);
  protected readonly columns = TASK_STATUSES;

  protected readonly dialog = signal<DialogState | null>(null);
  protected readonly saving = signal(false);
  protected readonly pendingDelete = signal<Task | null>(null);
  protected readonly deleting = signal(false);

  protected openCreate(status: TaskStatus = 'TODO'): void {
    this.dialog.set({ mode: 'create', status });
  }

  protected openEdit(task: Task): void {
    this.dialog.set({ mode: 'edit', task });
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected save(input: TaskInput): void {
    const state = this.dialog();
    if (!state) return;
    const request$: Observable<Task> =
      state.mode === 'create' ? this.store.create(input) : this.store.update(state.task.id, input);

    this.saving.set(true);
    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.dialog.set(null);
      },
      error: () => {
        this.saving.set(false);
        this.store.error.set('Failed to save the task.');
      },
    });
  }

  protected askDelete(task: Task): void {
    this.pendingDelete.set(task);
  }

  protected cancelDelete(): void {
    if (!this.deleting()) this.pendingDelete.set(null);
  }

  protected confirmDelete(): void {
    const task = this.pendingDelete();
    if (!task) return;

    this.deleting.set(true);
    this.store.remove(task.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
      },
      error: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.store.error.set('Failed to delete the task.');
      },
    });
  }

  protected drop(event: CdkDragDrop<TaskStatus, TaskStatus, Task>): void {
    if (event.previousContainer === event.container) return;
    this.store.moveTo(event.item.data, event.container.data);
  }
}

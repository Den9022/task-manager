import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  output,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TASK_STATUSES, Task, TaskInput, TaskStatus } from '../../core/task.model';

@Component({
  selector: 'app-task-dialog',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cancel.emit()' },
  templateUrl: './task-dialog.component.html',
  styleUrl: './task-dialog.component.css',
})
export class TaskDialogComponent implements OnInit {
  readonly task = input<Task | null>(null);
  readonly initialStatus = input<TaskStatus>('TODO');
  readonly saving = input(false);
  readonly save = output<TaskInput>();
  readonly cancel = output<void>();

  protected readonly statuses = TASK_STATUSES;

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(/\S/)]],
    description: ['', Validators.maxLength(5000)],
    status: this.fb.control<TaskStatus>('TODO'),
  });

  ngOnInit(): void {
    const task = this.task();
    this.form.setValue(
      task
        ? { title: task.title, description: task.description, status: task.status }
        : { title: '', description: '', status: this.initialStatus() },
    );
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.save.emit({ ...value, title: value.title.trim(), description: value.description.trim() });
  }
}

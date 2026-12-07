import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TASK_STATUSES, Task, TaskStatus } from '../../core/task.model';

@Component({
  selector: 'app-task-card',
  imports: [DatePipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.css',
})
export class TaskCardComponent {
  readonly task = input.required<Task>();
  readonly statusChange = output<TaskStatus>();
  readonly edit = output<void>();
  readonly delete = output<void>();

  protected readonly statuses = TASK_STATUSES;
}

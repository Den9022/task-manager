import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { Task } from '../core/task.model';

let sequence = 0;

export function makeTask(overrides: Partial<Task> = {}): Task {
  sequence++;
  return {
    id: `task-${sequence}`,
    title: `Task ${sequence}`,
    description: '',
    status: 'TODO',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

@Injectable()
export class FakeTaskSocketService {
  readonly connected = signal(false);
  readonly created$ = new Subject<Task>();
  readonly updated$ = new Subject<Task>();
  readonly deleted$ = new Subject<{ id: string }>();
  readonly connect$ = new Subject<void>();

  simulateConnect(): void {
    this.connected.set(true);
    this.connect$.next();
  }

  simulateDisconnect(): void {
    this.connected.set(false);
  }
}

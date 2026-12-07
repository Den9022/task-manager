import { Injectable, OnDestroy, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { Task } from './task.model';

@Injectable({ providedIn: 'root' })
export class TaskSocketService implements OnDestroy {
  private readonly socket: Socket = io({
    path: '/socket.io',
    transports: ['websocket'],
  });

  readonly connected = signal(false);

  readonly created$ = new Subject<Task>();
  readonly updated$ = new Subject<Task>();
  readonly deleted$ = new Subject<{ id: string }>();
  readonly connect$ = new Subject<void>();

  constructor() {
    this.socket.on('connect', () => {
      this.connected.set(true);
      this.connect$.next();
    });
    this.socket.on('disconnect', () => this.connected.set(false));
    this.socket.on('task:created', (t: Task) => this.created$.next(t));
    this.socket.on('task:updated', (t: Task) => this.updated$.next(t));
    this.socket.on('task:deleted', (p: { id: string }) => this.deleted$.next(p));
  }

  ngOnDestroy(): void {
    this.socket.disconnect();
  }
}

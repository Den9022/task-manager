import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { FakeTaskSocketService, makeTask } from '../testing/task-testing';
import { TaskApiService } from './task-api.service';
import { TaskSocketService } from './task-socket.service';
import { TaskStore } from './task-store.service';

describe('TaskStore', () => {
  let store: TaskStore;
  let socket: FakeTaskSocketService;
  let api: jest.Mocked<Pick<TaskApiService, 'list' | 'create' | 'update' | 'remove'>>;

  beforeEach(() => {
    api = {
      list: jest.fn().mockReturnValue(of([])),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        TaskStore,
        FakeTaskSocketService,
        { provide: TaskSocketService, useExisting: FakeTaskSocketService },
        { provide: TaskApiService, useValue: api },
      ],
    });

    store = TestBed.inject(TaskStore);
    socket = TestBed.inject(FakeTaskSocketService);
  });

  it('loads the tasks exactly once, when the socket connects', () => {
    expect(api.list).not.toHaveBeenCalled();

    socket.simulateConnect();

    expect(api.list).toHaveBeenCalledTimes(1);
  });

  it('does not duplicate the echo of a task this client created', () => {
    socket.simulateConnect();
    const task = makeTask();
    api.create.mockReturnValue(of(task));

    store.create({ title: task.title, description: '', status: 'TODO' }).subscribe();
    socket.created$.next(task);

    expect(store.tasks()).toEqual([task]);
  });

  it('applies newer updates and ignores stale ones', () => {
    socket.simulateConnect();
    const task = makeTask({ title: 'Original', updatedAt: '2026-01-01T10:00:00.000Z' });
    socket.created$.next(task);

    const newer = { ...task, title: 'Newer', updatedAt: '2026-01-01T12:00:00.000Z' };
    const stale = { ...task, title: 'Stale', updatedAt: '2026-01-01T11:00:00.000Z' };
    socket.updated$.next(newer);
    socket.updated$.next(stale);

    expect(store.tasks()).toEqual([newer]);
  });

  it('does not call the API when a task is moved to its current status', () => {
    const task = makeTask({ status: 'TODO' });
    api.list.mockReturnValue(of([task]));
    socket.simulateConnect();

    store.moveTo(task, 'TODO');

    expect(api.update).not.toHaveBeenCalled();
  });
});

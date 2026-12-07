import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { TaskSocketService } from './core/task-socket.service';
import { Task, TaskStatus } from './core/task.model';
import { FakeTaskSocketService, makeTask } from './testing/task-testing';

describe('AppComponent (integration)', () => {
  let fixture: ComponentFixture<AppComponent>;
  let http: HttpTestingController;
  let socket: FakeTaskSocketService;
  let el: HTMLElement;

  const render = () => fixture.detectChanges();

  const column = (status: TaskStatus) => el.querySelector(`section[data-status="${status}"]`)!;
  const titlesIn = (status: TaskStatus) =>
    Array.from(column(status).querySelectorAll('app-task-card h3')).map((h) => h.textContent);
  const cardOf = (title: string) =>
    Array.from(el.querySelectorAll('app-task-card')).find(
      (c) => c.querySelector('h3')?.textContent === title,
    )!;
  const buttonIn = (root: Element, label: string) =>
    Array.from(root.querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;
  const dialog = () => el.querySelector('app-task-dialog');
  const alertText = () => el.querySelector('[role="alert"]')?.textContent?.trim();

  const type = (selector: string, value: string) => {
    const input = dialog()!.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const save = () => {
    dialog()!.querySelector('form')!.dispatchEvent(new Event('submit'));
    render();
  };

  const connectWith = (tasks: Task[]) => {
    socket.simulateConnect();
    http.expectOne({ method: 'GET', url: '/api/tasks' }).flush(tasks);
    render();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        FakeTaskSocketService,
        { provide: TaskSocketService, useExisting: FakeTaskSocketService },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    socket = TestBed.inject(FakeTaskSocketService);
    fixture = TestBed.createComponent(AppComponent);
    el = fixture.nativeElement;
    render();
  });

  afterEach(() => {
    http.verify();
    jest.restoreAllMocks();
  });

  describe('listing', () => {
    it('loads the tasks into their status columns once connected', () => {
      connectWith([
        makeTask({ title: 'Plan', status: 'TODO' }),
        makeTask({ title: 'Build', status: 'IN_PROGRESS' }),
        makeTask({ title: 'Ship', status: 'DONE' }),
      ]);

      expect(el.querySelector('.status')?.textContent).toContain('Live');
      expect(titlesIn('TODO')).toEqual(['Plan']);
      expect(titlesIn('IN_PROGRESS')).toEqual(['Build']);
      expect(titlesIn('DONE')).toEqual(['Ship']);
    });

    it('reloads the list after a reconnect', () => {
      connectWith([makeTask({ title: 'Before' })]);
      socket.simulateDisconnect();
      render();
      expect(el.querySelector('.status')?.textContent).toContain('Connecting…');

      connectWith([makeTask({ title: 'After' })]);

      expect(titlesIn('TODO')).toEqual(['After']);
    });
  });

  describe('real-time changes from other clients', () => {
    let task: Task;

    beforeEach(() => {
      task = makeTask({ title: 'Shared', status: 'TODO' });
      connectWith([task]);
    });

    it('shows a task created elsewhere without reloading', () => {
      socket.created$.next(makeTask({ title: 'Remote', status: 'DONE' }));
      render();

      expect(titlesIn('DONE')).toEqual(['Remote']);
    });

    it('moves a task whose status was changed elsewhere', () => {
      socket.updated$.next({ ...task, status: 'IN_PROGRESS', updatedAt: '2026-01-01T11:00:00.000Z' });
      render();

      expect(titlesIn('TODO')).toEqual([]);
      expect(titlesIn('IN_PROGRESS')).toEqual(['Shared']);
    });

    it('removes a task deleted elsewhere', () => {
      socket.deleted$.next({ id: task.id });
      render();

      expect(titlesIn('TODO')).toEqual([]);
    });
  });

  it('creates a task via the dialog', () => {
    connectWith([]);

    buttonIn(el, '+ New task').click();
    render();
    type('input', 'Write tests');
    type('textarea', 'With Jest');
    save();

    const req = http.expectOne({ method: 'POST', url: '/api/tasks' });
    expect(req.request.body).toEqual({ title: 'Write tests', description: 'With Jest', status: 'TODO' });
    req.flush(makeTask({ title: 'Write tests', description: 'With Jest' }));
    render();

    expect(dialog()).toBeNull();
    expect(titlesIn('TODO')).toEqual(['Write tests']);
  });

  it('edits a task via the dialog', () => {
    const task = makeTask({ title: 'Old title', description: 'Details' });
    connectWith([task]);

    buttonIn(cardOf('Old title'), 'Edit').click();
    render();
    type('input', 'New title');
    save();

    const req = http.expectOne({ method: 'PATCH', url: `/api/tasks/${task.id}` });
    expect(req.request.body).toEqual({ title: 'New title', description: 'Details', status: 'TODO' });
    req.flush({ ...task, title: 'New title', updatedAt: '2026-01-01T11:00:00.000Z' });
    render();

    expect(dialog()).toBeNull();
    expect(titlesIn('TODO')).toEqual(['New title']);
  });

  describe('deleting a task', () => {
    let task: Task;
    const confirmDialog = () => el.querySelector('app-confirm-dialog');

    beforeEach(() => {
      task = makeTask({ title: 'Obsolete' });
      connectWith([task]);
      buttonIn(cardOf('Obsolete'), 'Delete').click();
      render();
    });

    it('asks for confirmation, then deletes the task', () => {
      expect(confirmDialog()?.textContent).toContain('Are you sure you want to delete “Obsolete”?');

      buttonIn(confirmDialog()!, 'Delete').click();
      render();
      expect(buttonIn(confirmDialog()!, 'Deleting…').disabled).toBe(true);

      http.expectOne({ method: 'DELETE', url: `/api/tasks/${task.id}` }).flush(null);
      render();

      expect(confirmDialog()).toBeNull();
      expect(titlesIn('TODO')).toEqual([]);
    });

    it('keeps the task when the confirmation is cancelled', () => {
      buttonIn(confirmDialog()!, 'Cancel').click();
      render();

      expect(confirmDialog()).toBeNull();
      expect(titlesIn('TODO')).toEqual(['Obsolete']);
    });
  });

  describe('changing the status on a card', () => {
    let task: Task;

    beforeEach(async () => {
      task = makeTask({ title: 'Movable', status: 'TODO' });
      connectWith([task]);
      await fixture.whenStable();
    });

    const selectStatus = (status: TaskStatus) => {
      const select = cardOf('Movable').querySelector('select')!;
      select.value = status;
      select.dispatchEvent(new Event('change'));
      render();
    };

    it('moves the card immediately and persists the change', () => {
      selectStatus('DONE');

      expect(titlesIn('DONE')).toEqual(['Movable']);
      const req = http.expectOne({ method: 'PATCH', url: `/api/tasks/${task.id}` });
      expect(req.request.body).toEqual({ status: 'DONE' });
      req.flush({ ...task, status: 'DONE', updatedAt: '2026-01-01T11:00:00.000Z' });
    });

    it('moves the card back and shows an error when the request fails', () => {
      selectStatus('DONE');

      http
        .expectOne({ method: 'PATCH', url: `/api/tasks/${task.id}` })
        .flush('boom', { status: 500, statusText: 'Server Error' });
      render();

      expect(titlesIn('TODO')).toEqual(['Movable']);
      expect(alertText()).toContain('Failed to move the task.');
    });
  });
});

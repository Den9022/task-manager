import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TaskInput } from '../../core/task.model';
import { TaskDialogComponent } from './task-dialog.component';

describe('TaskDialogComponent', () => {
  let fixture: ComponentFixture<TaskDialogComponent>;
  let el: HTMLElement;
  let saved: TaskInput[];

  const titleInput = () => el.querySelector('input') as HTMLInputElement;
  const errorText = () => el.querySelector('.error')?.textContent?.trim();

  const type = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const submit = () => {
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    saved = [];
    TestBed.configureTestingModule({ imports: [TaskDialogComponent] });
    fixture = TestBed.createComponent(TaskDialogComponent);
    fixture.componentInstance.save.subscribe((value) => saved.push(value));
    fixture.detectChanges();
    el = fixture.nativeElement;
  });

  it('does not save an empty title and shows the validation error', () => {
    expect(errorText()).toBeUndefined();

    submit();

    expect(saved).toEqual([]);
    expect(errorText()).toBe('Title is required.');
  });

  it('treats a whitespace-only title as empty', () => {
    type(titleInput(), '   ');
    submit();

    expect(saved).toEqual([]);
    expect(errorText()).toBe('Title is required.');
  });

  it('emits the trimmed values on save', () => {
    type(titleInput(), '  Write tests  ');
    type(el.querySelector('textarea')!, '  with Jest ');
    submit();

    expect(saved).toEqual([{ title: 'Write tests', description: 'with Jest', status: 'TODO' }]);
  });
});

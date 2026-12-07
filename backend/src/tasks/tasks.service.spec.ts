import { NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Task } from './task.schema';
import { TaskStatus } from './task-status.enum';
import { TaskEvents, TasksGateway } from './tasks.gateway';
import { TasksService } from './tasks.service';

const json = {
  id: '6650f0f0f0f0f0f0f0f0f0f0',
  title: 'Write tests',
  description: '',
  status: TaskStatus.TODO,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('TasksService', () => {
  let service: TasksService;
  let model: { create: jest.Mock; findByIdAndUpdate: jest.Mock };
  let gateway: { broadcast: jest.Mock };

  beforeEach(async () => {
    model = { create: jest.fn(), findByIdAndUpdate: jest.fn() };
    gateway = { broadcast: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: getModelToken(Task.name), useValue: model },
        { provide: TasksGateway, useValue: gateway },
      ],
    }).compile();

    service = moduleRef.get(TasksService);
  });

  it('broadcasts a task only after it has been persisted', async () => {
    model.create.mockResolvedValue({ toJSON: () => json });

    await expect(service.create({ title: json.title })).resolves.toEqual(json);
    expect(gateway.broadcast).toHaveBeenCalledWith(TaskEvents.Created, json);
  });

  it('does not broadcast when the database write fails', async () => {
    model.create.mockRejectedValue(new Error('db down'));

    await expect(service.create({ title: 'x' })).rejects.toThrow('db down');
    expect(gateway.broadcast).not.toHaveBeenCalled();
  });

  it('throws NotFoundException and does not broadcast when updating a missing task', async () => {
    model.findByIdAndUpdate.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

    await expect(service.update(json.id, { title: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    expect(gateway.broadcast).not.toHaveBeenCalled();
  });
});

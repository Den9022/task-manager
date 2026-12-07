import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './task.schema';
import { TaskEvents, TasksGateway } from './tasks.gateway';

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task.name) private readonly taskModel: Model<Task>,
    private readonly gateway: TasksGateway,
  ) {}

  async findAll() {
    const tasks = await this.taskModel.find().sort({ createdAt: 1 }).exec();
    return tasks.map((t) => t.toJSON());
  }

  async findOne(id: string) {
    const task = await this.taskModel.findById(id).exec();
    if (!task) throw new NotFoundException(`Task ${id} not found`);
    return task.toJSON();
  }

  async create(dto: CreateTaskDto) {
    const task = (await this.taskModel.create(dto)).toJSON();
    this.gateway.broadcast(TaskEvents.Created, task);
    return task;
  }

  async update(id: string, dto: UpdateTaskDto) {
    const updated = await this.taskModel
      .findByIdAndUpdate(id, dto, { new: true, runValidators: true })
      .exec();
    if (!updated) throw new NotFoundException(`Task ${id} not found`);
    const task = updated.toJSON();
    this.gateway.broadcast(TaskEvents.Updated, task);
    return task;
  }

  async remove(id: string) {
    const deleted = await this.taskModel.findByIdAndDelete(id).exec();
    if (!deleted) throw new NotFoundException(`Task ${id} not found`);
    this.gateway.broadcast(TaskEvents.Deleted, { id });
  }
}

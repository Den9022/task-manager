import { INestApplication } from '@nestjs/common';
import { getConnectionToken, MongooseModule } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { configureApp } from '../src/app.setup';
import { TasksModule } from '../src/tasks/tasks.module';

jest.setTimeout(60_000);

describe('Tasks API + WebSocket (integration)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication;
  let connection: Connection;
  let baseUrl: string;
  const clients: Socket[] = [];

  const api = () => request(app.getHttpServer());

  const connectClient = () =>
    new Promise<Socket>((resolve, reject) => {
      const client = io(baseUrl, { transports: ['websocket'], forceNew: true });
      clients.push(client);
      client.once('connect', () => resolve(client));
      client.once('connect_error', reject);
    });

  const nextEvent = <T = any>(client: Socket, event: string) =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`No "${event}" event received`)), 3000);
      client.once(event, (payload: T) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

  const createTask = async (body: object = { title: 'Task' }) =>
    (await api().post('/api/tasks').send(body).expect(201)).body;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    const moduleRef = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(mongo.getUri('taskmanager-test')), TasksModule],
    }).compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://localhost:${port}`;
    connection = app.get(getConnectionToken());
  });

  afterEach(async () => {
    clients.splice(0).forEach((c) => c.disconnect());
    await connection.collection('tasks').deleteMany({});
  });

  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
  });

  describe('REST API', () => {
    it('creates a task with default status', async () => {
      const task = await createTask({ title: '  Write tests  ', description: 'Jest' });

      expect(task).toEqual({
        id: expect.any(String),
        title: 'Write tests',
        description: 'Jest',
        status: 'TODO',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('persists the task in MongoDB', async () => {
      const task = await createTask({ title: 'Persisted' });

      const stored = await connection.collection('tasks').findOne({});
      expect(stored?._id.toString()).toBe(task.id);
      expect(stored?.title).toBe('Persisted');
    });

    it('lists tasks in creation order', async () => {
      await createTask({ title: 'First' });
      await createTask({ title: 'Second' });

      const { body } = await api().get('/api/tasks').expect(200);
      expect(body.map((t: { title: string }) => t.title)).toEqual(['First', 'Second']);
    });

    it('updates only the given fields', async () => {
      const task = await createTask({ title: 'Old', description: 'Keep me' });

      const { body } = await api().patch(`/api/tasks/${task.id}`).send({ title: 'New' }).expect(200);

      expect(body).toMatchObject({ title: 'New', description: 'Keep me', status: 'TODO' });
    });

    it('moves a task through every status', async () => {
      const task = await createTask();

      for (const status of ['IN_PROGRESS', 'DONE', 'TODO']) {
        const { body } = await api().patch(`/api/tasks/${task.id}`).send({ status }).expect(200);
        expect(body.status).toBe(status);
      }
    });

    it('deletes a task', async () => {
      const task = await createTask();

      await api().delete(`/api/tasks/${task.id}`).expect(204);
      await api().get(`/api/tasks/${task.id}`).expect(404);
    });

    describe('validation and errors', () => {
      it.each([
        ['missing title', {}],
        ['empty title', { title: '' }],
        ['unknown status', { title: 'Task', status: 'BLOCKED' }],
        ['unknown field', { title: 'Task', priority: 'high' }],
      ])('rejects create with %s (400)', async (_case, body) => {
        await api().post('/api/tasks').send(body).expect(400);
        expect(await connection.collection('tasks').countDocuments()).toBe(0);
      });

      it('rejects a malformed id (400)', async () => {
        await api().patch('/api/tasks/not-an-id').send({ title: 'x' }).expect(400);
      });

      it('returns 404 for a non-existent task', async () => {
        await api().patch('/api/tasks/6650f0f0f0f0f0f0f0f0f0f0').send({ title: 'x' }).expect(404);
      });
    });
  });

  describe('real-time sync over WebSocket', () => {
    it('broadcasts a created task to every connected client', async () => {
      const [a, b] = await Promise.all([connectClient(), connectClient()]);
      const received = Promise.all([nextEvent(a, 'task:created'), nextEvent(b, 'task:created')]);

      const task = await createTask({ title: 'Shared' });

      expect(await received).toEqual([task, task]);
    });

    it('broadcasts an updated task', async () => {
      const client = await connectClient();
      const task = await createTask();
      const received = nextEvent(client, 'task:updated');

      const { body } = await api().patch(`/api/tasks/${task.id}`).send({ status: 'DONE' }).expect(200);

      expect(await received).toEqual(body);
    });

    it('broadcasts the id of a deleted task', async () => {
      const client = await connectClient();
      const task = await createTask();
      const received = nextEvent(client, 'task:deleted');

      await api().delete(`/api/tasks/${task.id}`).expect(204);

      expect(await received).toEqual({ id: task.id });
    });

    it('does not broadcast when the request is rejected', async () => {
      const client = await connectClient();
      const events: string[] = [];
      client.onAny((event: string) => events.push(event));

      await api().post('/api/tasks').send({ title: '' }).expect(400);
      await api().patch('/api/tasks/6650f0f0f0f0f0f0f0f0f0f0').send({ title: 'x' }).expect(404);
      await new Promise((r) => setTimeout(r, 200));

      expect(events).toEqual([]);
    });
  });
});

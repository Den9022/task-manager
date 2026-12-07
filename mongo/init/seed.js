const now = new Date();

db.getSiblingDB('taskmanager').tasks.insertMany([
  {
    title: 'Try real-time sync',
    description: 'Open the app in two browser windows and move this card to another column.',
    status: 'TODO',
    createdAt: now,
    updatedAt: now,
  },
  {
    title: 'Explore the board',
    description: 'Create, edit and delete tasks, or drag them between columns.',
    status: 'IN_PROGRESS',
    createdAt: new Date(now.getTime() + 1),
    updatedAt: new Date(now.getTime() + 1),
  },
]);

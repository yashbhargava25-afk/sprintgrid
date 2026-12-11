const { z } = require("zod");
const { TASK_STATUSES, TASK_PRIORITIES } = require("../utils/constants");
const { objectIdString } = require("./workspace.validator");

const subtaskInputSchema = z.object({
  _id: objectIdString.optional(),
  title: z.string().trim().min(1).max(200),
  completed: z.boolean().optional().default(false),
});

const createTaskSchema = {
  params: z.object({ workspaceId: objectIdString }),
  body: z.object({
    projectId: objectIdString,
    title: z.string().trim().min(2).max(200),
    description: z.string().trim().max(5000).optional().default(""),
    status: z.enum(TASK_STATUSES).optional().default("To Do"),
    priority: z.enum(TASK_PRIORITIES).optional().default("Medium"),
    storyPoints: z.coerce.number().int().min(0).max(100).optional().default(1),
    position: z.coerce.number().int().min(0).optional().default(0),
    tags: z.array(z.string().trim().min(1).max(30)).max(15).optional().default([]),
    dueDate: z.coerce.date(),
    startDate: z.coerce.date().optional().nullable(),
    assigneeId: objectIdString.optional().nullable(),
    assignees: z.array(objectIdString).max(20).optional().default([]),
    subtasks: z.array(subtaskInputSchema).max(50).optional().default([]),
    dependencies: z.array(objectIdString).max(20).optional().default([]),
    attachments: z.array(z.string().trim().max(500)).max(20).optional().default([]),
  }),
};

const updateTaskSchema = {
  params: z.object({
    workspaceId: objectIdString,
    taskId: objectIdString,
  }),
  body: z.object({
    projectId: objectIdString.optional(),
    title: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().max(5000).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    storyPoints: z.coerce.number().int().min(0).max(100).optional(),
    position: z.coerce.number().int().min(0).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(15).optional(),
    dueDate: z.coerce.date().optional(),
    startDate: z.coerce.date().optional().nullable(),
    assigneeId: objectIdString.optional().nullable(),
    assignees: z.array(objectIdString).max(20).optional(),
    subtasks: z.array(subtaskInputSchema).max(50).optional(),
    dependencies: z.array(objectIdString).max(20).optional(),
    attachments: z.array(z.string().trim().max(500)).max(20).optional(),
    version: z.coerce.number().int().min(0).optional(),
    __v: z.coerce.number().int().min(0).optional(),
  }),
};

const moveTaskSchema = {
  params: z.object({
    workspaceId: objectIdString,
    taskId: objectIdString,
  }),
  body: z.object({
    status: z.enum(TASK_STATUSES),
    position: z.coerce.number().int().min(0).optional().default(0),
    version: z.coerce.number().int().min(0).optional(),
    __v: z.coerce.number().int().min(0).optional(),
  }),
};

const listTasksQuerySchema = {
  params: z.object({ workspaceId: objectIdString }),
  query: z.object({
    projectId: objectIdString.optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    assigneeId: objectIdString.optional(),
    tag: z.string().trim().max(30).optional(),
    overdue: z.enum(["true", "false"]).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
};

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  listTasksQuerySchema,
};

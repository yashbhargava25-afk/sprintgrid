const mongoose = require("mongoose");
const { TASK_STATUSES, TASK_PRIORITIES } = require("../utils/constants");

const subtaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true }
);

const taskSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: "", maxlength: 5000 },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: "To Do",
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: "Medium",
    },
    storyPoints: { type: Number, default: 1, min: 0, max: 100 },
    position: { type: Number, default: 0 },
    tags: { type: [String], default: [] },
    dueDate: { type: Date, required: true },
    startDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignees: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    subtasks: { type: [subtaskSchema], default: [] },
    dependencies: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Task" }],
      default: [],
    },
    attachments: { type: [String], default: [] },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    reminders: {
      dueSoonSentFor: { type: Date, default: null },
      overdueSentFor: { type: Date, default: null },
      lastSlaAlertAt: { type: Date, default: null },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    versionKey: "__v",
  }
);

// Compound indexes for multi-tenant board, filter, and SLA queries
taskSchema.index({ workspaceId: 1, status: 1, assigneeId: 1 });
taskSchema.index({ workspaceId: 1, projectId: 1, status: 1, position: 1 });
taskSchema.index({ workspaceId: 1, dueDate: 1, status: 1 });
taskSchema.index({ workspaceId: 1, createdAt: -1 });
taskSchema.index({ title: "text", description: "text", tags: "text" });

taskSchema.pre("validate", function syncAssigneesAndProgress(next) {
  if (this.assignees && this.assignees.length > 0 && !this.assigneeId) {
    this.assigneeId = this.assignees[0];
  } else if (this.assigneeId && (!this.assignees || this.assignees.length === 0)) {
    this.assignees = [this.assigneeId];
  } else if (
    this.assigneeId &&
    this.assignees &&
    !this.assignees.some((id) => id.toString() === this.assigneeId.toString())
  ) {
    this.assignees.unshift(this.assigneeId);
  }

  if (this.subtasks && this.subtasks.length > 0) {
    const doneCount = this.subtasks.filter((s) => s.completed).length;
    this.progress = Math.round((doneCount / this.subtasks.length) * 100);
  } else if (this.status === "Done") {
    this.progress = 100;
  }

  if (this.status === "Done" && !this.completedAt) {
    this.completedAt = new Date();
  } else if (this.status !== "Done" && this.completedAt) {
    this.completedAt = null;
  }

  next();
});

module.exports = mongoose.model("Task", taskSchema);

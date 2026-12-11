const cron = require("node-cron");
const Task = require("../models/Task");
const Workspace = require("../models/Workspace");
const { NOTIFICATION_TYPES } = require("../utils/constants");
const { notify } = require("./notification.service");
const { logger } = require("../config/logger");

const DUE_SOON_WINDOW_MS = 24 * 60 * 60 * 1000;
let scheduledJob = null;

const scanSlaAndDeadlines = async () => {
  const now = new Date();
  const soon = new Date(now.getTime() + DUE_SOON_WINDOW_MS);
  let dueSoonCount = 0;
  let overdueCount = 0;

  try {
    // 1. Due within 24 hours (atomic claim prevents duplicate notifications across workers)
    const dueSoonCandidates = await Task.find({
      status: { $ne: "Done" },
      dueDate: { $gte: now, $lte: soon },
      $expr: { $ne: ["$reminders.dueSoonSentFor", "$dueDate"] },
    })
      .select("_id workspaceId projectId title dueDate priority assigneeId assignees createdBy")
      .lean();

    for (const candidate of dueSoonCandidates) {
      const claimed = await Task.findOneAndUpdate(
        {
          _id: candidate._id,
          status: { $ne: "Done" },
          dueDate: candidate.dueDate,
          "reminders.dueSoonSentFor": { $ne: candidate.dueDate },
        },
        {
          $set: {
            "reminders.dueSoonSentFor": candidate.dueDate,
            "reminders.lastSlaAlertAt": now,
          },
        },
        { new: true }
      );
      if (!claimed) continue;

      const recipients = [
        ...(claimed.assignees || []),
        claimed.assigneeId,
        claimed.createdBy,
      ];
      await notify({
        workspaceId: claimed.workspaceId,
        recipients,
        type: NOTIFICATION_TYPES.TASK_DUE_SOON,
        title: "Task due within 24 hours",
        message: `"${claimed.title}" is due soon (${claimed.priority} priority).`,
        taskId: claimed._id,
        projectId: claimed.projectId,
        meta: { dueDate: claimed.dueDate, priority: claimed.priority },
      });
      dueSoonCount += 1;
    }

    // 2. Overdue tasks (prioritizing High / Critical SLA breaches + all open overdue)
    const overdueCandidates = await Task.find({
      status: { $ne: "Done" },
      dueDate: { $lt: now },
      $expr: { $ne: ["$reminders.overdueSentFor", "$dueDate"] },
    })
      .select("_id workspaceId projectId title dueDate priority assigneeId assignees createdBy")
      .lean();

    for (const candidate of overdueCandidates) {
      const claimed = await Task.findOneAndUpdate(
        {
          _id: candidate._id,
          status: { $ne: "Done" },
          dueDate: candidate.dueDate,
          "reminders.overdueSentFor": { $ne: candidate.dueDate },
        },
        {
          $set: {
            "reminders.overdueSentFor": candidate.dueDate,
            "reminders.lastSlaAlertAt": now,
          },
        },
        { new: true }
      );
      if (!claimed) continue;

      const workspace = await Workspace.findById(claimed.workspaceId)
        .select("members")
        .lean();
      const adminIds = (workspace?.members || [])
        .filter((m) => m.role === "OWNER" || m.role === "ADMIN")
        .map((m) => m.userId);

      const isHighSla =
        claimed.priority === "High" || claimed.priority === "Critical";

      const recipients = [
        ...(claimed.assignees || []),
        claimed.assigneeId,
        claimed.createdBy,
        ...(isHighSla ? adminIds : []),
      ];

      await notify({
        workspaceId: claimed.workspaceId,
        recipients,
        type: isHighSla
          ? NOTIFICATION_TYPES.SLA_BREACH
          : NOTIFICATION_TYPES.TASK_OVERDUE,
        title: isHighSla ? "SLA Breach: High-Priority Overdue" : "Task Overdue",
        message: `"${claimed.title}" missed its deadline and is still ${claimed.status}.`,
        taskId: claimed._id,
        projectId: claimed.projectId,
        meta: { dueDate: claimed.dueDate, priority: claimed.priority },
      });
      overdueCount += 1;
    }

    if (dueSoonCount > 0 || overdueCount > 0) {
      logger.info({ dueSoonCount, overdueCount }, "SLA reminder scan completed");
    }

    return { dueSoonCount, overdueCount };
  } catch (err) {
    logger.error({ err }, "SLA reminder scan failed");
    return null;
  }
};

const startSlaReminderWorker = (schedule = process.env.SLA_CRON_SCHEDULE || "0 * * * *") => {
  if (scheduledJob) return scheduledJob;
  scheduledJob = cron.schedule(schedule, () => {
    scanSlaAndDeadlines();
  });
  logger.info({ schedule }, "SLA reminder cron worker started");
  return scheduledJob;
};

const stopSlaReminderWorker = () => {
  if (scheduledJob) {
    scheduledJob.stop();
    scheduledJob = null;
  }
};

module.exports = {
  scanSlaAndDeadlines,
  startSlaReminderWorker,
  stopSlaReminderWorker,
};

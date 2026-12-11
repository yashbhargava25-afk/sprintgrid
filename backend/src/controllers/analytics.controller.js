const mongoose = require("mongoose");
const Task = require("../models/Task");
const { asyncHandler } = require("../utils/asyncHandler");
const { TASK_STATUSES, TASK_PRIORITIES } = require("../utils/constants");

const getWorkspaceAnalytics = asyncHandler(async (req, res) => {
  const workspaceId = req.workspace._id;
  const projectId = req.query.projectId
    ? new mongoose.Types.ObjectId(req.query.projectId)
    : null;

  const baseMatch = { workspaceId };
  if (projectId) baseMatch.projectId = projectId;

  const now = new Date();
  const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);

  const [
    statusAgg,
    priorityAgg,
    teamAgg,
    pointsAgg,
    overdueBottlenecks,
    completedByDayAgg,
    createdByDayAgg,
  ] = await Promise.all([
    Task.aggregate([
      { $match: baseMatch },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: baseMatch },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: baseMatch },
      {
        $unwind: {
          path: "$assignees",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $group: {
          _id: "$assignees",
          total: { $sum: 1 },
          done: { $sum: { $cond: [{ $eq: ["$status", "Done"] }, 1, 0] } },
          inProgress: {
            $sum: {
              $cond: [
                { $in: ["$status", ["In Progress", "In Review"]] },
                1,
                0,
              ],
            },
          },
          overdue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "Done"] },
                    { $lt: ["$dueDate", now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          storyPointsDone: {
            $sum: {
              $cond: [{ $eq: ["$status", "Done"] }, "$storyPoints", 0],
            },
          },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      {
        $project: {
          userId: "$_id",
          name: {
            $ifNull: [{ $arrayElemAt: ["$user.name", 0] }, "Unassigned"],
          },
          email: { $ifNull: [{ $arrayElemAt: ["$user.email", 0] }, ""] },
          total: 1,
          done: 1,
          inProgress: 1,
          overdue: 1,
          storyPointsDone: 1,
          completionRate: {
            $cond: [
              { $gt: ["$total", 0] },
              { $round: [{ $multiply: [{ $divide: ["$done", "$total"] }, 100] }, 0] },
              0,
            ],
          },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Task.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: null,
          totalTasks: { $sum: 1 },
          doneTasks: { $sum: { $cond: [{ $eq: ["$status", "Done"] }, 1, 0] } },
          totalPoints: { $sum: "$storyPoints" },
          completedPoints: {
            $sum: { $cond: [{ $eq: ["$status", "Done"] }, "$storyPoints", 0] },
          },
          overdueTasks: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$status", "Done"] },
                    { $lt: ["$dueDate", now] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Task.find({
      ...baseMatch,
      status: { $ne: "Done" },
      dueDate: { $lt: now },
    })
      .populate("assigneeId", "name email avatarUrl")
      .populate("projectId", "name key color")
      .sort({ dueDate: 1 })
      .limit(10)
      .lean(),
    Task.aggregate([
      {
        $match: {
          ...baseMatch,
          status: "Done",
          completedAt: { $gte: fourteenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$completedAt" },
          },
          completedCount: { $sum: 1 },
          completedPoints: { $sum: "$storyPoints" },
        },
      },
    ]),
    Task.aggregate([
      {
        $match: {
          ...baseMatch,
          createdAt: { $gte: fourteenDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
          },
          createdCount: { $sum: 1 },
          createdPoints: { $sum: "$storyPoints" },
        },
      },
    ]),
  ]);

  const statusCounts = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]));
  for (const row of statusAgg) statusCounts[row._id] = row.count;

  const priorityCounts = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0]));
  for (const row of priorityAgg) priorityCounts[row._id] = row.count;

  const totals = pointsAgg[0] || {
    totalTasks: 0,
    doneTasks: 0,
    totalPoints: 0,
    completedPoints: 0,
    overdueTasks: 0,
  };

  // Build 14-day burndown & velocity series
  const completedMap = new Map(completedByDayAgg.map((d) => [d._id, d]));
  const createdMap = new Map(createdByDayAgg.map((d) => [d._id, d]));
  const velocitySeries = [];
  let remainingPoints = totals.totalPoints;

  for (let i = 13; i >= 0; i--) {
    const day = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = day.toISOString().slice(0, 10);
    const completedDay = completedMap.get(key);
    const createdDay = createdMap.get(key);
    remainingPoints = Math.max(
      0,
      remainingPoints - (completedDay?.completedPoints || 0)
    );

    velocitySeries.push({
      date: key,
      label: key.slice(5),
      completedTasks: completedDay?.completedCount || 0,
      createdTasks: createdDay?.createdCount || 0,
      completedPoints: completedDay?.completedPoints || 0,
      remainingPoints,
    });
  }

  res.json({
    kpis: {
      totalTasks: totals.totalTasks,
      completedTasks: totals.doneTasks,
      overdueTasks: totals.overdueTasks,
      completionRate:
        totals.totalTasks > 0
          ? Math.round((totals.doneTasks / totals.totalTasks) * 100)
          : 0,
      totalStoryPoints: totals.totalPoints,
      completedStoryPoints: totals.completedPoints,
    },
    statusDistribution: TASK_STATUSES.map((status) => ({
      status,
      count: statusCounts[status],
    })),
    priorityDistribution: TASK_PRIORITIES.map((priority) => ({
      priority,
      count: priorityCounts[priority],
    })),
    teamWorkload: teamAgg,
    velocitySeries,
    overdueBottlenecks,
  });
});

module.exports = { getWorkspaceAnalytics };

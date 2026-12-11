const ExcelJS = require("exceljs");
const Task = require("../models/Task");
const AuditLog = require("../models/AuditLog");

const STATUS_COLORS = {
  Backlog: { argb: "FFF1F5F9" },
  "To Do": { argb: "FFEDE9FE" },
  "In Progress": { argb: "FFCFFAFE" },
  "In Review": { argb: "FFFEF3C7" },
  Done: { argb: "FFDCFCE7" },
};

const PRIORITY_COLORS = {
  Low: { argb: "FFDCFCE7" },
  Medium: { argb: "FFFEF3C7" },
  High: { argb: "FFFEE2E2" },
  Critical: { argb: "FFFECACA" },
};

const autoFitColumns = (worksheet, minWidth = 12, maxWidth = 48) => {
  worksheet.columns.forEach((column) => {
    let maxLen = minWidth;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const value = cell.value == null ? "" : String(cell.value);
      const len = value.split("\n")[0].length + 4;
      if (len > maxLen) maxLen = len;
    });
    column.width = Math.min(maxLen, maxWidth);
  });
};

const styleHeaderRow = (row) => {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E293B" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
};

const buildTaskFilter = ({ workspaceId, projectId, from, to }) => {
  const filter = { workspaceId };
  if (projectId) filter.projectId = projectId;
  if (from || to) {
    filter.dueDate = {};
    if (from) filter.dueDate.$gte = new Date(from);
    if (to) filter.dueDate.$lte = new Date(to);
  }
  return filter;
};

const generateWorkspaceWorkbookBuffer = async ({
  workspace,
  projectId,
  from,
  to,
}) => {
  const taskFilter = buildTaskFilter({
    workspaceId: workspace._id,
    projectId,
    from,
    to,
  });

  const [tasks, auditLogs] = await Promise.all([
    Task.find(taskFilter)
      .populate("projectId", "name key")
      .populate("assigneeId", "name email")
      .populate("assignees", "name email")
      .sort({ createdAt: -1 })
      .lean(),
    AuditLog.find({ workspaceId: workspace._id })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean(),
  ]);

  const now = new Date();
  const totalTasks = tasks.length;
  const doneTasks = tasks.filter((t) => t.status === "Done").length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== "Done" && t.dueDate && new Date(t.dueDate) < now
  ).length;
  const totalPoints = tasks.reduce((acc, t) => acc + (t.storyPoints || 0), 0);
  const completedPoints = tasks
    .filter((t) => t.status === "Done")
    .reduce((acc, t) => acc + (t.storyPoints || 0), 0);
  const completionRate =
    totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SprintGrid";
  workbook.created = now;

  // Sheet 1: Executive Summary
  const summarySheet = workbook.addWorksheet("Executive Summary");
  summarySheet.views = [{ state: "frozen", ySplit: 1 }];
  summarySheet.addRow([
    "Workspace Report",
    workspace.name,
    "Generated At",
    now.toISOString(),
  ]);
  styleHeaderRow(summarySheet.getRow(1));

  summarySheet.addRow([]);
  summarySheet.addRow(["Metric", "Value"]);
  styleHeaderRow(summarySheet.getRow(3));
  summarySheet.addRows([
    ["Total Tasks", totalTasks],
    ["Completed Tasks", doneTasks],
    ["Completion Rate (%)", `${completionRate}%`],
    ["Overdue Open Tasks", overdueTasks],
    ["Total Story Points", totalPoints],
    ["Completed Story Points", completedPoints],
  ]);

  summarySheet.addRow([]);
  const workloadHeader = summarySheet.addRow([
    "Team Member",
    "Email",
    "Assigned Tasks",
    "In Progress / Review",
    "Done",
    "Overdue",
    "Story Points",
  ]);
  styleHeaderRow(workloadHeader);

  const memberStats = new Map();
  tasks.forEach((task) => {
    const assigneeList =
      task.assignees && task.assignees.length > 0
        ? task.assignees
        : task.assigneeId
        ? [task.assigneeId]
        : [{ _id: "unassigned", name: "Unassigned", email: "-" }];

    assigneeList.forEach((person) => {
      const key = String(person._id || "unassigned");
      if (!memberStats.has(key)) {
        memberStats.set(key, {
          name: person.name || "Unassigned",
          email: person.email || "-",
          total: 0,
          active: 0,
          done: 0,
          overdue: 0,
          points: 0,
        });
      }
      const stat = memberStats.get(key);
      stat.total += 1;
      stat.points += task.storyPoints || 0;
      if (task.status === "Done") stat.done += 1;
      else if (task.status === "In Progress" || task.status === "In Review")
        stat.active += 1;
      if (task.status !== "Done" && task.dueDate && new Date(task.dueDate) < now)
        stat.overdue += 1;
    });
  });

  for (const stat of memberStats.values()) {
    summarySheet.addRow([
      stat.name,
      stat.email,
      stat.total,
      stat.active,
      stat.done,
      stat.overdue,
      stat.points,
    ]);
  }
  autoFitColumns(summarySheet, 14, 40);

  // Sheet 2: Detailed Task Register
  const registerSheet = workbook.addWorksheet("Detailed Task Register");
  registerSheet.views = [{ state: "frozen", ySplit: 1 }];
  registerSheet.columns = [
    { header: "Task ID", key: "id" },
    { header: "Project", key: "project" },
    { header: "Title", key: "title" },
    { header: "Status", key: "status" },
    { header: "Priority", key: "priority" },
    { header: "Story Points", key: "storyPoints" },
    { header: "Progress (%)", key: "progress" },
    { header: "Assignee", key: "assignee" },
    { header: "Due Date", key: "dueDate" },
    { header: "Tags", key: "tags" },
  ];
  styleHeaderRow(registerSheet.getRow(1));
  registerSheet.autoFilter = "A1:J1";

  tasks.forEach((task) => {
    const assigneeNames =
      task.assignees && task.assignees.length > 0
        ? task.assignees.map((u) => u.name).join(", ")
        : task.assigneeId?.name || "Unassigned";

    const row = registerSheet.addRow({
      id: String(task._id),
      project: task.projectId
        ? `${task.projectId.key} - ${task.projectId.name}`
        : "-",
      title: task.title,
      status: task.status,
      priority: task.priority,
      storyPoints: task.storyPoints ?? 0,
      progress: task.progress ?? 0,
      assignee: assigneeNames,
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "-",
      tags: (task.tags || []).join(", "),
    });

    const statusCell = row.getCell("status");
    if (STATUS_COLORS[task.status]) {
      statusCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: STATUS_COLORS[task.status],
      };
      statusCell.font = { bold: true };
    }

    const priorityCell = row.getCell("priority");
    if (PRIORITY_COLORS[task.priority]) {
      priorityCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: PRIORITY_COLORS[task.priority],
      };
      priorityCell.font = { bold: true };
    }
  });
  autoFitColumns(registerSheet, 12, 46);

  // Sheet 3: Audit Trail
  const auditSheet = workbook.addWorksheet("Audit Trail");
  auditSheet.views = [{ state: "frozen", ySplit: 1 }];
  auditSheet.columns = [
    { header: "Timestamp (UTC)", key: "createdAt" },
    { header: "Actor", key: "actorName" },
    { header: "Actor Email", key: "actorEmail" },
    { header: "Action", key: "action" },
    { header: "Entity", key: "entityType" },
    { header: "Entity ID", key: "entityId" },
    { header: "Summary", key: "summary" },
    { header: "Request ID", key: "requestId" },
  ];
  styleHeaderRow(auditSheet.getRow(1));

  auditLogs.forEach((entry) => {
    auditSheet.addRow({
      createdAt: entry.createdAt ? new Date(entry.createdAt).toISOString() : "-",
      actorName: entry.actorName || "System",
      actorEmail: entry.actorEmail || "-",
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ? String(entry.entityId) : "-",
      summary: entry.summary,
      requestId: entry.requestId || "-",
    });
  });
  autoFitColumns(auditSheet, 14, 52);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
};

const escapeCsv = (val) => {
  const str = val == null ? "" : String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const generateTasksCsv = async ({ workspaceId, projectId, from, to }) => {
  const filter = buildTaskFilter({ workspaceId, projectId, from, to });
  const tasks = await Task.find(filter)
    .populate("projectId", "name key")
    .populate("assigneeId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  const headers = [
    "Task ID",
    "Project",
    "Title",
    "Status",
    "Priority",
    "Story Points",
    "Progress",
    "Assignee",
    "Due Date",
    "Tags",
  ];
  const lines = [headers.join(",")];

  for (const task of tasks) {
    lines.push(
      [
        task._id,
        task.projectId ? `${task.projectId.key} - ${task.projectId.name}` : "",
        task.title,
        task.status,
        task.priority,
        task.storyPoints ?? 0,
        `${task.progress ?? 0}%`,
        task.assigneeId?.name || "Unassigned",
        task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "",
        (task.tags || []).join("; "),
      ]
        .map(escapeCsv)
        .join(",")
    );
  }

  return lines.join("\n");
};

module.exports = {
  generateWorkspaceWorkbookBuffer,
  generateTasksCsv,
};

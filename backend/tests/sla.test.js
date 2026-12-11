const request = require("supertest");
const { createApp } = require("../src/app");
const Task = require("../src/models/Task");
const Notification = require("../src/models/Notification");
const { scanSlaAndDeadlines } = require("../src/services/slaReminder.service");
const { seedDatabase } = require("../scripts/seed");

describe("SLA Reminder Worker & Seed Script", () => {
  const app = createApp();

  it("dispatches deduplicated due-soon and SLA-breach notifications without repeat spam", async () => {
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "SLA Owner",
        email: "sla@example.com",
        password: "Password123!",
      })
      .expect(201);

    const token = reg.body.accessToken;
    const wsId = reg.body.defaultWorkspaceId;
    const ownerId = reg.body.user._id;

    // Register a member and add to workspace so notifications have a distinct assignee recipient
    const memberReg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "SLA Assignee",
        email: "assignee@example.com",
        password: "Password123!",
      })
      .expect(201);

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/members`)
      .set("Authorization", `Bearer ${token}`)
      .send({ email: "assignee@example.com", role: "MEMBER" })
      .expect(201);

    const projRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/projects`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const projectId = projRes.body.projects[0]._id;

    const now = Date.now();
    await Task.create([
      {
        workspaceId: wsId,
        projectId,
        title: "Due Within 6 Hours",
        status: "In Progress",
        priority: "Medium",
        dueDate: new Date(now + 6 * 60 * 60 * 1000),
        assigneeId: memberReg.body.user._id,
        assignees: [memberReg.body.user._id],
        createdBy: ownerId,
      },
      {
        workspaceId: wsId,
        projectId,
        title: "Overdue Critical SLA Task",
        status: "To Do",
        priority: "Critical",
        dueDate: new Date(now - 2 * 60 * 60 * 1000),
        assigneeId: memberReg.body.user._id,
        assignees: [memberReg.body.user._id],
        createdBy: ownerId,
      },
    ]);

    const firstRun = await scanSlaAndDeadlines();
    expect(firstRun).toEqual({ dueSoonCount: 1, overdueCount: 1 });

    const notifications = await Notification.find({ workspaceId: wsId }).lean();
    const types = notifications.map((n) => n.type);
    expect(types).toContain("TASK_DUE_SOON");
    expect(types).toContain("SLA_BREACH");

    // Second consecutive run must not emit duplicate reminders
    const secondRun = await scanSlaAndDeadlines();
    expect(secondRun).toEqual({ dueSoonCount: 0, overdueCount: 0 });
  });

  it("seeds demo accounts, workspace, projects, and sprint tasks cleanly", async () => {
    const result = await seedDatabase({ onlyIfEmpty: false, reset: true });
    expect(result.skipped).toBe(false);
    expect(result.usersCount).toBe(5);
    expect(result.projectsCount).toBe(2);
    expect(result.tasksCount).toBe(5);

    // Running again with onlyIfEmpty skips cleanly
    const second = await seedDatabase({ onlyIfEmpty: true, reset: false });
    expect(second.skipped).toBe(true);
  });
});

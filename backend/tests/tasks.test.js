const request = require("supertest");
const { createApp } = require("../src/app");

describe("Task Lifecycle, Optimistic Concurrency & Audit Trail", () => {
  const app = createApp();

  it("creates, moves, enforces __v optimistic concurrency conflict, and records AuditLogs", async () => {
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Lead Dev",
        email: "lead@example.com",
        password: "Password123!",
      })
      .expect(201);

    const token = reg.body.accessToken;
    const wsId = reg.body.defaultWorkspaceId;

    const projRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/projects`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    const projectId = projRes.body.projects[0]._id;

    const createRes = await request(app)
      .post(`/api/v1/workspaces/${wsId}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        projectId,
        title: "Implement Kanban Drag & Drop",
        priority: "High",
        storyPoints: 5,
        dueDate: new Date(Date.now() + 172800000).toISOString(),
        subtasks: [
          { title: "Column layout", completed: true },
          { title: "Optimistic update", completed: false },
        ],
      })
      .expect(201);

    const task = createRes.body.task;
    expect(task.progress).toBe(50);
    expect(task.__v).toBe(0);

    // Move task with current version -> succeeds and increments __v
    const moveRes = await request(app)
      .patch(`/api/v1/workspaces/${wsId}/tasks/${task._id}/move`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "In Progress", position: 1, __v: 0 })
      .expect(200);

    expect(moveRes.body.task.status).toBe("In Progress");
    expect(moveRes.body.task.__v).toBe(1);

    // Stale __v=0 triggers 409 Conflict
    await request(app)
      .patch(`/api/v1/workspaces/${wsId}/tasks/${task._id}/move`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "Done", position: 0, __v: 0 })
      .expect(409);

    // Audit trail contains TASK_CREATED and TASK_STATUS_CHANGED
    const auditRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/audit-logs`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    const actions = auditRes.body.logs.map((l) => l.action);
    expect(actions).toContain("TASK_CREATED");
    expect(actions).toContain("TASK_STATUS_CHANGED");
  });
});

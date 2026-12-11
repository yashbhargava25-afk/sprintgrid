const request = require("supertest");
const { createApp } = require("../src/app");

describe("Multi-Tenant Workspace RBAC Isolation", () => {
  const app = createApp();

  it("prevents a user in Workspace A from reading or writing Workspace B resources and enforces VIEWER read-only", async () => {
    const userARes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "User A",
        email: "usera@example.com",
        password: "Password123!",
        workspaceName: "Workspace A",
      })
      .expect(201);

    const userBRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "User B",
        email: "userb@example.com",
        password: "Password123!",
        workspaceName: "Workspace B",
      })
      .expect(201);

    const viewerRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Viewer User",
        email: "viewer@example.com",
        password: "Password123!",
      })
      .expect(201);

    const tokenA = userARes.body.accessToken;
    const wsA = userARes.body.defaultWorkspaceId;
    const tokenB = userBRes.body.accessToken;
    const wsB = userBRes.body.defaultWorkspaceId;

    // User A cannot access Workspace B
    await request(app)
      .get(`/api/v1/workspaces/${wsB}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(403);

    await request(app)
      .get(`/api/v1/workspaces/${wsB}/tasks`)
      .set("Authorization", `Bearer ${tokenA}`)
      .expect(403);

    // User A invites Viewer as VIEWER into Workspace A
    await request(app)
      .post(`/api/v1/workspaces/${wsA}/members`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ email: "viewer@example.com", role: "VIEWER" })
      .expect(201);

    const projectsRes = await request(app)
      .get(`/api/v1/workspaces/${wsA}/projects`)
      .set("Authorization", `Bearer ${viewerRes.body.accessToken}`)
      .expect(200);

    const projectId = projectsRes.body.projects[0]._id;

    // VIEWER can read tasks but cannot create tasks
    await request(app)
      .get(`/api/v1/workspaces/${wsA}/tasks`)
      .set("Authorization", `Bearer ${viewerRes.body.accessToken}`)
      .expect(200);

    await request(app)
      .post(`/api/v1/workspaces/${wsA}/tasks`)
      .set("Authorization", `Bearer ${viewerRes.body.accessToken}`)
      .send({
        projectId,
        title: "Unauthorized task",
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(403);

    // User B still cannot read Workspace A projects
    await request(app)
      .get(`/api/v1/workspaces/${wsA}/projects`)
      .set("Authorization", `Bearer ${tokenB}`)
      .expect(403);
  });
});

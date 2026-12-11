const http = require("http");
const request = require("supertest");
const { io: ioClient } = require("socket.io-client");
const { createApp } = require("../src/app");
const { initSocket, closeSocket } = require("../src/sockets");

describe("Authenticated Socket.IO Handshake, Room Isolation & Broadcasts", () => {
  let server;
  let baseUrl;
  const app = createApp();

  beforeEach((done) => {
    server = http.createServer(app);
    initSocket(server);
    server.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://localhost:${port}`;
      done();
    });
  });

  afterEach(async () => {
    await closeSocket();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("rejects unauthenticated sockets, blocks cross-workspace joins, and isolates room broadcasts", async () => {
    // 1. Unauthenticated connection must fail
    await new Promise((resolve, reject) => {
      const badClient = ioClient(baseUrl, {
        transports: ["websocket"],
        reconnection: false,
      });
      badClient.on("connect", () => {
        badClient.disconnect();
        reject(new Error("Unauthenticated socket should not connect"));
      });
      badClient.on("connect_error", (err) => {
        expect(err.message).toMatch(/Unauthorized/i);
        badClient.disconnect();
        resolve();
      });
    });

    // 2. Register User A (Workspace A) and User B (Workspace B)
    const resA = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Socket User A",
        email: "socka@example.com",
        password: "Password123!",
      })
      .expect(201);

    const resB = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Socket User B",
        email: "sockb@example.com",
        password: "Password123!",
      })
      .expect(201);

    const clientA = ioClient(baseUrl, {
      auth: { token: `Bearer ${resA.body.accessToken}` },
      transports: ["websocket"],
      reconnection: false,
    });

    const clientB = ioClient(baseUrl, {
      auth: { token: `Bearer ${resB.body.accessToken}` },
      transports: ["websocket"],
      reconnection: false,
    });

    await Promise.all([
      new Promise((resolve, reject) => {
        clientA.on("connect", resolve);
        clientA.on("connect_error", reject);
      }),
      new Promise((resolve, reject) => {
        clientB.on("connect", resolve);
        clientB.on("connect_error", reject);
      }),
    ]);

    // User A can join Workspace A; blocked from Workspace B
    const joinOwn = await new Promise((resolve) => {
      clientA.emit(
        "workspace:join",
        { workspaceId: resA.body.defaultWorkspaceId },
        resolve
      );
    });
    expect(joinOwn.ok).toBe(true);

    const joinOther = await new Promise((resolve) => {
      clientA.emit(
        "workspace:join",
        { workspaceId: resB.body.defaultWorkspaceId },
        resolve
      );
    });
    expect(joinOther.ok).toBe(false);
    expect(joinOther.error).toMatch(/Forbidden/i);

    // 3. Verify room-scoped broadcast isolation on task creation & Kanban move
    const projRes = await request(app)
      .get(`/api/v1/workspaces/${resA.body.defaultWorkspaceId}/projects`)
      .set("Authorization", `Bearer ${resA.body.accessToken}`)
      .expect(200);
    const projectId = projRes.body.projects[0]._id;

    let clientBReceived = false;
    clientB.on("task:created", () => {
      clientBReceived = true;
    });
    clientB.on("task:moved", () => {
      clientBReceived = true;
    });

    const taskCreatedPromise = new Promise((resolve) => {
      clientA.once("task:created", resolve);
    });

    const createdRes = await request(app)
      .post(`/api/v1/workspaces/${resA.body.defaultWorkspaceId}/tasks`)
      .set("Authorization", `Bearer ${resA.body.accessToken}`)
      .send({
        projectId,
        title: "Socket Broadcast Isolation Task",
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      })
      .expect(201);

    const createdEvent = await taskCreatedPromise;
    expect(createdEvent.task.title).toBe("Socket Broadcast Isolation Task");

    const taskMovedPromise = new Promise((resolve) => {
      clientA.once("task:moved", resolve);
    });

    await request(app)
      .patch(
        `/api/v1/workspaces/${resA.body.defaultWorkspaceId}/tasks/${createdRes.body.task._id}/move`
      )
      .set("Authorization", `Bearer ${resA.body.accessToken}`)
      .send({ status: "In Progress", position: 0, __v: 0 })
      .expect(200);

    const movedEvent = await taskMovedPromise;
    expect(movedEvent.toStatus).toBe("In Progress");

    // Allow event loop flush and confirm Workspace B client never received Workspace A events
    await new Promise((r) => setTimeout(r, 100));
    expect(clientBReceived).toBe(false);

    clientA.disconnect();
    clientB.disconnect();
  });
});

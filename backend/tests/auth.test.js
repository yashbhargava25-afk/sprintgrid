const request = require("supertest");
const { createApp } = require("../src/app");

describe("Auth & Refresh Token Rotation", () => {
  const app = createApp();

  it("registers a user, creates default workspace, logs in, and rotates refresh tokens with reuse detection", async () => {
    const regRes = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Alice Owner",
        email: "alice@example.com",
        password: "Password123!",
        workspaceName: "Alpha Team",
      })
      .expect(201);

    expect(regRes.body.accessToken).toBeDefined();
    expect(regRes.body.defaultWorkspaceId).toBeDefined();
    expect(regRes.body.user.email).toBe("alice@example.com");

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "alice@example.com",
        password: "Password123!",
      })
      .expect(200);

    const cookies1 = loginRes.headers["set-cookie"];
    expect(cookies1).toBeDefined();

    // Wait 1 second or rely on unique jti for distinct token hash
    const refreshRes1 = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies1)
      .expect(200);

    expect(refreshRes1.body.accessToken).toBeDefined();
    const cookies2 = refreshRes1.headers["set-cookie"];
    expect(cookies2).toBeDefined();

    // Replaying old refresh cookie (cookies1) triggers reuse detection and revokes family
    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies1)
      .expect(401);

    // Even the newer rotated token from the compromised family is now rejected
    await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies2)
      .expect(401);
  });

  it("rejects NoSQL operator injection payloads via Zod & sanitization", async () => {
    await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: { $ne: null },
        password: "Password123!",
      })
      .expect(400);
  });
});

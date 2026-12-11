const request = require("supertest");
const ExcelJS = require("exceljs");
const { createApp } = require("../src/app");

describe("Formatted Multi-Sheet ExcelJS Reporting", () => {
  const app = createApp();

  it("generates a valid 3-sheet .xlsx workbook with Executive Summary, Detailed Task Register, and Audit Trail", async () => {
    const reg = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Report Admin",
        email: "report@example.com",
        password: "Password123!",
      })
      .expect(201);

    const token = reg.body.accessToken;
    const wsId = reg.body.defaultWorkspaceId;

    const projRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/projects`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    await request(app)
      .post(`/api/v1/workspaces/${wsId}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        projectId: projRes.body.projects[0]._id,
        title: "Prepare Q4 Board Report",
        priority: "Critical",
        status: "Done",
        storyPoints: 8,
        dueDate: new Date().toISOString(),
      })
      .expect(201);

    const exportRes = await request(app)
      .get(`/api/v1/workspaces/${wsId}/reports/export?format=xlsx`)
      .set("Authorization", `Bearer ${token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(exportRes.headers["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(exportRes.body);
    const sheetNames = wb.worksheets.map((s) => s.name);
    expect(sheetNames).toEqual([
      "Executive Summary",
      "Detailed Task Register",
      "Audit Trail",
    ]);

    const register = wb.getWorksheet("Detailed Task Register");
    expect(register.rowCount).toBeGreaterThanOrEqual(2);
    expect(register.getRow(1).getCell(3).value).toBe("Title");
    expect(register.getRow(2).getCell(3).value).toBe("Prepare Q4 Board Report");
  });
});

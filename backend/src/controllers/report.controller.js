const { asyncHandler } = require("../utils/asyncHandler");
const { AUDIT_ACTIONS } = require("../utils/constants");
const { recordAudit } = require("../services/audit.service");
const {
  generateWorkspaceWorkbookBuffer,
  generateTasksCsv,
} = require("../services/report.service");

const exportReport = asyncHandler(async (req, res) => {
  const format = String(req.query.format || "xlsx").toLowerCase();
  const projectId = req.query.projectId || null;
  const from = req.query.from || null;
  const to = req.query.to || null;

  await recordAudit({
    workspaceId: req.workspace._id,
    actor: req.user,
    action: AUDIT_ACTIONS.REPORT_EXPORTED,
    entityType: "Report",
    summary: `Exported ${format.toUpperCase()} workspace report`,
    after: { format, projectId, from, to },
    req,
  });

  if (format === "csv") {
    const csv = await generateTasksCsv({
      workspaceId: req.workspace._id,
      projectId,
      from,
      to,
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${req.workspace.slug}-tasks.csv"`
    );
    return res.send(csv);
  }

  const buffer = await generateWorkspaceWorkbookBuffer({
    workspace: req.workspace,
    projectId,
    from,
    to,
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${req.workspace.slug}-executive-report.xlsx"`
  );
  return res.send(buffer);
});

module.exports = { exportReport };

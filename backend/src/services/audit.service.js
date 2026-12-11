const AuditLog = require("../models/AuditLog");
const { logger } = require("../config/logger");

const recordAudit = async ({
  workspaceId,
  actor = null,
  action,
  entityType,
  entityId = null,
  summary,
  before = null,
  after = null,
  req = null,
}) => {
  try {
    return await AuditLog.create({
      workspaceId,
      actorId: actor?._id || actor?.id || null,
      actorName: actor?.name || "System",
      actorEmail: actor?.email || null,
      action,
      entityType,
      entityId,
      summary,
      before,
      after,
      ip: req?.ip || req?.socket?.remoteAddress || null,
      userAgent: req?.headers?.["user-agent"] || null,
      requestId: req?.requestId || null,
    });
  } catch (err) {
    logger.error({ err, action, entityType }, "Failed to persist audit log");
    return null;
  }
};

module.exports = { recordAudit };

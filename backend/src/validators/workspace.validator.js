const { z } = require("zod");
const { WORKSPACE_ROLES } = require("../utils/constants");

const objectIdString = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid identifier format");

const createWorkspaceSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional().default(""),
    slaHoursThreshold: z.coerce.number().int().min(1).max(168).optional(),
  }),
};

const updateWorkspaceSchema = {
  params: z.object({ workspaceId: objectIdString }),
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    slaHoursThreshold: z.coerce.number().int().min(1).max(168).optional(),
  }),
};

const addMemberSchema = {
  params: z.object({ workspaceId: objectIdString }),
  body: z.object({
    email: z.string().trim().email().toLowerCase(),
    role: z
      .enum([
        WORKSPACE_ROLES.ADMIN,
        WORKSPACE_ROLES.MEMBER,
        WORKSPACE_ROLES.VIEWER,
      ])
      .default(WORKSPACE_ROLES.MEMBER),
  }),
};

const updateMemberRoleSchema = {
  params: z.object({
    workspaceId: objectIdString,
    memberId: objectIdString,
  }),
  body: z.object({
    role: z.enum(Object.values(WORKSPACE_ROLES)),
  }),
};

module.exports = {
  objectIdString,
  createWorkspaceSchema,
  updateWorkspaceSchema,
  addMemberSchema,
  updateMemberRoleSchema,
};

const { z } = require("zod");
const { objectIdString } = require("./workspace.validator");

const createProjectSchema = {
  params: z.object({ workspaceId: objectIdString }),
  body: z.object({
    name: z.string().trim().min(2).max(100),
    key: z
      .string()
      .trim()
      .min(2)
      .max(10)
      .regex(/^[a-zA-Z0-9]+$/, "Project key must be alphanumeric")
      .transform((v) => v.toUpperCase()),
    description: z.string().trim().max(500).optional().default(""),
    color: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional()
      .default("#2563EB"),
  }),
};

const updateProjectSchema = {
  params: z.object({
    workspaceId: objectIdString,
    projectId: objectIdString,
  }),
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  }),
};

module.exports = { createProjectSchema, updateProjectSchema };

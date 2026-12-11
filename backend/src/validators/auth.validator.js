const { z } = require("zod");

const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
    avatarUrl: z.string().url().optional().nullable().or(z.literal("")),
    workspaceName: z.string().trim().min(2).max(100).optional(),
  }),
};

const loginSchema = {
  body: z.object({
    email: z.string().trim().email("Invalid email address").toLowerCase(),
    password: z.string().min(1, "Password is required"),
  }),
};

const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    password: z.string().min(8).max(128).optional(),
    avatarUrl: z.string().url().optional().nullable().or(z.literal("")),
  }),
};

module.exports = { registerSchema, loginSchema, updateProfileSchema };

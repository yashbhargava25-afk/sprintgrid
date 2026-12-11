const { z } = require("zod");
const { objectIdString } = require("./workspace.validator");

const createCommentSchema = {
  params: z.object({
    workspaceId: objectIdString,
    taskId: objectIdString,
  }),
  body: z.object({
    body: z.string().trim().min(1, "Comment cannot be empty").max(2000),
  }),
};

module.exports = { createCommentSchema };

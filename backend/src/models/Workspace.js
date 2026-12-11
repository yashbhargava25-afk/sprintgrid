const mongoose = require("mongoose");
const { WORKSPACE_ROLES } = require("../utils/constants");

const workspaceMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      enum: Object.values(WORKSPACE_ROLES),
      default: WORKSPACE_ROLES.MEMBER,
      required: true,
    },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const workspaceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: { type: String, trim: true, default: "", maxlength: 500 },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    members: { type: [workspaceMemberSchema], default: [] },
    slaHoursThreshold: { type: Number, default: 24, min: 1, max: 168 },
  },
  { timestamps: true }
);

workspaceSchema.index({ "members.userId": 1 });
workspaceSchema.index({ ownerId: 1 });

module.exports = mongoose.model("Workspace", workspaceSchema);

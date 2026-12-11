const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  {
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    data: { type: Buffer, required: true },
    contentType: {
      type: String,
      required: true,
      enum: ["image/jpeg", "image/png"],
    },
    size: { type: Number, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Image", imageSchema);

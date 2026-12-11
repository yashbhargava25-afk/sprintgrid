const multer = require("multer");
const { ApiError } = require("../utils/ApiError");

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpg", "image/jpeg", "image/png"];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, "Only .jpg, .jpeg, and .png files are allowed"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE + 1, files: 1 },
});

const uploadSingleImage = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") {
      return next(new ApiError(400, "Image must be 2 MB or smaller"));
    }
    return next(err instanceof ApiError ? err : new ApiError(400, err.message));
  });
};

module.exports = { uploadSingleImage };

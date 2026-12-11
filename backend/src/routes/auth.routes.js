const express = require("express");
const {
  register,
  login,
  refresh,
  logout,
  getProfile,
  updateProfile,
} = require("../controllers/auth.controller");
const { uploadImage } = require("../controllers/image.controller");
const { protect } = require("../middleware/auth.middleware");
const { validate } = require("../middleware/validate.middleware");
const {
  authRateLimiter,
  uploadRateLimiter,
} = require("../middleware/sanitize.middleware");
const { uploadSingleImage } = require("../middleware/upload.middleware");
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
} = require("../validators/auth.validator");

const router = express.Router();

router.post("/register", authRateLimiter, validate(registerSchema), register);
router.post("/login", authRateLimiter, validate(loginSchema), login);
router.post("/refresh", authRateLimiter, refresh);
router.post("/logout", logout);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, validate(updateProfileSchema), updateProfile);
router.post(
  "/upload-image",
  protect,
  uploadRateLimiter,
  uploadSingleImage,
  uploadImage
);

module.exports = router;

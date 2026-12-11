const parseOrigins = (value = "") =>
  value
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const getCorsOptions = () => {
  const allowedOrigins = parseOrigins(
    process.env.CLIENT_URL || "http://localhost:5173"
  );

  return {
    origin(origin, callback) {
      // Allow non-browser clients (curl, supertest, health checks) with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Workspace-ID", "X-Request-ID"],
    exposedHeaders: ["X-Request-ID", "Content-Disposition"],
  };
};

module.exports = { parseOrigins, getCorsOptions };

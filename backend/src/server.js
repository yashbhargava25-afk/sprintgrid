require("dotenv").config();
const http = require("http");
const { getEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const { logger } = require("./config/logger");
const { createApp } = require("./app");
const { initSocket, closeSocket } = require("./sockets");
const {
  startSlaReminderWorker,
  stopSlaReminderWorker,
} = require("./services/slaReminder.service");
const { seedDatabase } = require("../scripts/seed");

const startServer = async () => {
  const env = getEnv();
  await connectDB(env.MONGO_URI);

  if (env.AUTO_SEED === "true") {
    const seedRes = await seedDatabase({ onlyIfEmpty: true, reset: false });
    if (!seedRes.skipped) {
      logger.info(seedRes, "Auto-seeded initial demo workspace and sprint tasks");
    }
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "SprintGrid API + Socket.IO server listening");
    startSlaReminderWorker(env.SLA_CRON_SCHEDULE);
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down server gracefully");
    stopSlaReminderWorker();
    await closeSocket();
    httpServer.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
};

if (require.main === module) {
  startServer().catch((err) => {
    logger.fatal({ err }, "Failed to start server");
    process.exit(1);
  });
}

module.exports = { startServer };

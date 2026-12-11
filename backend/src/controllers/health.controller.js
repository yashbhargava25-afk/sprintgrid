const mongoose = require("mongoose");
const { getIO } = require("../sockets");

const healthCheck = async (req, res) => {
  const readyState = mongoose.connection.readyState;
  const mongoOk = readyState === 1;
  let pingOk = false;

  if (mongoOk && mongoose.connection.db) {
    try {
      await mongoose.connection.db.admin().ping();
      pingOk = true;
    } catch (_) {
      pingOk = false;
    }
  }

  const io = getIO();
  const socketStatus = io
    ? {
        initialized: true,
        connectedClients: io.engine?.clientsCount ?? 0,
      }
    : {
        initialized: false,
        connectedClients: 0,
      };

  const healthy = mongoOk && pingOk;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    dependencies: {
      mongodb: {
        connected: mongoOk && pingOk,
        readyState,
      },
      socketio: socketStatus,
    },
    requestId: req.requestId,
  });
};

module.exports = { healthCheck };

const { Server } = require("socket.io");
const { getCorsOptions } = require("../config/cors");
const { socketAuth } = require("./socketAuth");
const { registerSocketHandlers } = require("./handlers");

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: getCorsOptions(),
  });
  io.use(socketAuth);
  registerSocketHandlers(io);
  return io;
};

const getIO = () => io;

const closeSocket = async () => {
  if (io) {
    await io.close();
    io = null;
  }
};

module.exports = { initSocket, getIO, closeSocket };

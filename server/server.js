require("dotenv").config();
const { validateEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const { createApp } = require("./app");

let httpServer = null;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);

  try {
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await disconnectDB();
    console.log("Graceful shutdown complete.");
    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exit(1);
  }
};

const start = async () => {
  try {
    validateEnv({ requireMongoUri: true });
    await connectDB();

    const app = createApp();
    const PORT = Number(process.env.PORT) || 5000;

    httpServer = app.listen(PORT, () => {
      console.log(`Server running on ${PORT}`);
    });

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    await disconnectDB().catch(() => {});
    process.exit(1);
  }
};

start();

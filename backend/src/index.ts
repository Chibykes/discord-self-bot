import dotenv from "dotenv";
import express from "express";
import adminRoutes from "./routes/admin.js";
import indexRoutes from "./routes/index.js";
import logger from "./utils/logger.js";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3001";

const app = express();

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", frontendOrigin);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", indexRoutes);
app.use("/api/admin", adminRoutes);

app.listen(PORT, (error?: Error) => {
  if (error) {
    logger.error("Failed to start express server", { error });
    process.exit(1);
  }

  logger.info("Express server listening", { port: PORT });
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { reason });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", { error });
  process.exit(1);
});

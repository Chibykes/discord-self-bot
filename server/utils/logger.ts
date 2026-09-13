import "server-only";

import path from "node:path";
import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

const logsDir = path.join(process.cwd(), "logs");

const consoleFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaKeys = Object.keys(meta).filter(
    (key) => key !== "service" && key !== "splat",
  );
  const metaSuffix = metaKeys.length > 0 ? ` ${JSON.stringify(meta)}` : "";
  return `${timestamp} [${level}]: ${stack || message}${metaSuffix}`;
});

const fileFormat = combine(
  timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  errors({ stack: true }),
  json(),
);

const dailyRotateDefaults = {
  datePattern: "YYYY-MM-DD",
  maxFiles: "30d",
  zippedArchive: true,
} as const;

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL ?? "info",
  defaultMeta: { service: "discord-self-bot" },
  transports: [
    new winston.transports.Console({
      format: combine(
        colorize(),
        timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
        errors({ stack: true }),
        consoleFormat,
      ),
    }),
    new DailyRotateFile({
      ...dailyRotateDefaults,
      dirname: logsDir,
      filename: "application-%DATE%.log",
      format: fileFormat,
    }),
    new DailyRotateFile({
      ...dailyRotateDefaults,
      dirname: logsDir,
      filename: "error-%DATE%.log",
      level: "error",
      format: fileFormat,
    }),
  ],
});

export type Logger = winston.Logger;

export class AppLogger {
  static info(message: string, meta?: Record<string, unknown>) {
    logger.info(message, meta);
  }

  static warn(message: string, meta?: Record<string, unknown>) {
    logger.warn(message, meta);
  }

  static error(message: string, meta?: Record<string, unknown>) {
    logger.error(message, meta);
  }

  static debug(message: string, meta?: Record<string, unknown>) {
    logger.debug(message, meta);
  }

  static child(owner: string, configId: number) {
    return logger.child({ owner, configId });
  }
}

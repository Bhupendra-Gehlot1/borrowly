import { Redis } from "ioredis";
import { env } from "../config/env.js";

declare global {
  var __redis: Redis | undefined;
}

export const redis = global.__redis ?? new Redis(env.REDIS_URL);

if (env.NODE_ENV !== "production") {
  global.__redis = redis;
}

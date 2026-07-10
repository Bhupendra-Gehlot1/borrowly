import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
  PORT: z.string().default("3000"),
  NODE_ENV: z.enum(["development", "test", "production"]),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string().default("redis//localhost:6379"),
  JWT_ACCESS_SECRET: z.string(),
  JWT_REFRESH_SECRET: z.string(),
  CREDIT_BUREAU_WEBHOOK_SECRET: z.string(),
  PAYMENT_WEBHOOK_SECRET: z.string(),
  APP_BASE_URL: z.string().default("http://localhost:3000"),
});

export const env = envSchema.parse(process.env);

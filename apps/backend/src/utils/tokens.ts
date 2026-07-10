import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ACCESS_TOKEN_TTL, REFRESH_TOKEN_TTL } from "../constants/index.js";
import { randomUUID } from "node:crypto";
import { redis } from "./redis.js";

export const genrateAccessToken = (userId: string) => {
  return jwt.sign({ userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
};

export async function genrateRefreshToken(userId: string) {
  const sessionId = randomUUID();
  await redis.set(`refresh:${sessionId}`, userId, "EX", REFRESH_TOKEN_TTL);

  const token = jwt.sign({ userId, sessionId }, env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_TTL,
  });

  return token;
}

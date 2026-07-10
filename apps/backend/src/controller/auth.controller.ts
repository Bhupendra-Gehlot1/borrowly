import type { Request, Response } from "express";
import z from "zod";
import { prisma } from "../utils/prisma.js";
import { COPIES, REFRESH_TOKEN_TTL } from "../constants/index.js";
import bcrypt from "bcrypt";
import { genrateAccessToken, genrateRefreshToken } from "../utils/tokens.js";
import { env } from "../config/env.js";
import jwt from "jsonwebtoken";
import { redis } from "../utils/redis.js";

const AuthSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const postAuthRegister = async (req: Request, res: Response) => {
  const parsed = AuthSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { email, password } = parsed.data;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return res.status(409).json({ error: COPIES.userAlreadyExist });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { email, passwordHash },
    select: { id: true, email: true, createdAt: true },
  });

  return res.status(201).json({ user });
};

export async function postAuthLogin(req: Request, res: Response) {
  const parsed = AuthSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return res.status(401).json({ error: COPIES.invalidCredentials });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: COPIES.invalidCredentials });
  }

  const accessToken = genrateAccessToken(user.id);
  const refreshToken = await genrateRefreshToken(user.id);

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: REFRESH_TOKEN_TTL * 1000,
  });

  return res.status(200).json({ accessToken });
}

export async function PostAuthRefresh(req: Request, res: Response) {
  const token = req.cookies?.refreshToken;
  if (!token) {
    return res.status(401).json({ error: COPIES.invalidRefreshToken });
  }

  let payload: { userId: string; sessionId: string };
  try {
    payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as unknown as {
      userId: string;
      sessionId: string;
    };
  } catch {
    return res.status(401).json({ error: COPIES.invalidRefreshToken });
  }

  const storedUserId = await redis.get(`refresh:${payload.sessionId}`);

  if (!storedUserId || storedUserId != payload.userId) {
    return res.status(401).json({ error: COPIES.invalidRefreshToken });
  }

  await redis.del(`refresh:${payload.sessionId}`);

  const accessToken = genrateAccessToken(payload.userId);
  const newRefreshToken = await genrateRefreshToken(payload.userId);

  res.cookie("refreshToken", newRefreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: REFRESH_TOKEN_TTL * 1000,
  });

  return res.status(200).json({ accessToken });
}

export async function postAuthLogout(req: Request, res: Response) {
  const token = req.cookies?.refreshToken;

  if (token) {
    try {
      const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as unknown as {
        sessionId: string;
      };
      await redis.del(`refresh:${payload.sessionId}`);
    } catch {}
  }
  res.clearCookie("refreshToken");
  return res.status(200).json({ message: COPIES.loggedOut });
}

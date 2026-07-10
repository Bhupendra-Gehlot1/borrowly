import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";
import { COPIES } from "../constants/index.js";
import { env } from "../config/env.js";
import { error } from "node:console";

export interface AuthedRequest extends Request {
  userId?: string;
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: COPIES.missingAuth });
  }
  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: COPIES.missingAuth });
  }
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      userId: string;
    };
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ error: COPIES.invalidAccessToken });
  }
}

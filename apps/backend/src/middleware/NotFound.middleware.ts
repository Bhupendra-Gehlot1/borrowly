import type { Request, Response } from "express";
import { COPIES } from "../constants/index.js";

export function NotFoundMiddleware(req: Request, res: Response) {
  return res.status(404).json({ message: COPIES.routeNotFound });
}

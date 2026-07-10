import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { COPIES } from "../constants/index.js";

export async function simulatePaymentGateway(req: Request, res: Response) {
  const { idempotencyKey } = req.body;
  const success = Math.random() < 0.95;

  await fetch(`${env.APP_BASE_URL}/webhooks/payment`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-webhook-secret": env.PAYMENT_WEBHOOK_SECRET,
    },
    body: JSON.stringify({
      idempotencyKey,
      status: success ? "SUCCESS" : "FAILED",
    }),
  });

  return res.status(200).json({ message: COPIES.paymentGatewayNotified });
}

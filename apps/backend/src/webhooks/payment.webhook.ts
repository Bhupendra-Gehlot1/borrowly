import type { Request, Response } from "express";
import z from "zod";
import { env } from "../config/env.js";
import { COPIES } from "../constants/index.js";
import { prisma } from "../utils/prisma.js";

const webhookSchema = z.object({
  idempotencyKey: z.string(),
  status: z.enum(["SUCCESS", "FAILED"]),
});

export async function postPaymentWebhook(req: Request, res: Response) {
  const signature = req.get("x-webhook-secret");
  if (signature !== env.PAYMENT_WEBHOOK_SECRET) {
    return res.status(401).json({ error: COPIES.invalidWebhookSecret });
  }

  const parsed = webhookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { idempotencyKey, status } = parsed.data;

  const payment = await prisma.payment.findUnique({
    where: { idempotencyKey },
  });

  if (!payment) {
    return res.status(400).json({ error: COPIES.paymentNotFound });
  }

  if (payment?.status !== "PENDING") {
    return res.status(200).json({ message: COPIES.alreadyProcessed });
  }

  await prisma.payment.update({
    where: { idempotencyKey },
    data: { status },
  });

  if (status === "SUCCESS") {
    await prisma.loanApplication.updateMany({
      where: { offers: { some: { id: payment.OfferId } } },
      data: { status: "COMPLETED" },
    });
  }

  return res.status(200).json({ message: COPIES.paymentProcessed });
}

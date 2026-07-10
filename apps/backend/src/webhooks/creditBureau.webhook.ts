import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { COPIES, LENDER_NAMES } from "../constants/index.js";
import z from "zod";
import { prisma } from "../utils/prisma.js";

const webhookSchema = z.object({
  applicationId: z.string(),
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export async function postCreditBureauWebhook(req: Request, res: Response) {
  const signature = req.get("x-webhook-secret");
  if (signature !== env.CREDIT_BUREAU_WEBHOOK_SECRET) {
    return res.status(401).json({ error: COPIES.invalidWebhookSecret });
  }

  const parsed = webhookSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { applicationId, decision } = parsed.data;

  const application = await prisma.loanApplication.findUnique({
    where: { id: applicationId },
  });

  if (!application) {
    return res.status(404).json({ error: COPIES.applicationNotFound });
  }

  if (application.status !== "UNDER_REVIEW") {
    return res
      .status(200)
      .json({ message: COPIES.alreadyProcessed });
  }
  if (decision === "REJECTED") {
    await prisma.loanApplication.update({
      where: { id: applicationId },
      data: { status: "REJECTED" },
    });
    return res.status(200).json({ message: COPIES.applicationRejected });
  }

  const lenders = await Promise.all(
    LENDER_NAMES.map((name) =>
      prisma.lender.upsert({ where: { name }, create: { name }, update: {} }),
    ),
  );

  await Promise.all(
    lenders.map((lender) => {
      const interestRate = (5 + Math.random() * 10).toFixed(2);
      return prisma.offer.create({
        data: {
          loanApplicationId: application.id,
          lenderId: lender.id,
          interestRate,
          amountOffered: application.amountRequested,
          status: "PENDING",
        },
      });
    }),
  );

  await prisma.loanApplication.update({
    where: { id: applicationId },
    data: { status: "OFFER_READY" },
  });

  return res.status(200).json({ message: "Offers generated" });
}

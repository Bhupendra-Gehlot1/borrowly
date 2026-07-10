import type { Response } from "express";
import type { AuthedRequest } from "../middleware/Requireauth.middleware.js";
import z from "zod";
import { prisma } from "../utils/prisma.js";
import { creditBureauQueue } from "../queues/creditBureau.queue.js";
import { COPIES } from "../constants/index.js";

const createApplicationSchema = z.object({
  amountRequested: z.number().positive(),
});

export async function postApplication(req: AuthedRequest, res: Response) {
  const parsedApplication = createApplicationSchema.safeParse(req.body);
  if (!parsedApplication.success) {
    return res.status(400).json({ error: parsedApplication.error.flatten() });
  }

  const userId = req.userId!;

  const application = await prisma.loanApplication.create({
    data: {
      userID: userId,
      amountRequested: parsedApplication.data.amountRequested,
      status: "PENDING",
    },
  });

  await creditBureauQueue.add("process-application", {
    applicationId: application.id,
  });

  return res.status(201).json({ application });
}

export async function getApplication(req: AuthedRequest, res: Response) {
  const { id } = req.params;

  if (!id || typeof id !== "string") {
    return res.status(400).json({ error: COPIES.invalidApplicationId });
  }

  const application = await prisma.loanApplication.findUnique({
    where: { id },
    include: {
      offers: { include: { lender: true, payment: true } },
    },
  });

  if (!application) {
    return res.status(404).json({ error: COPIES.applicationNotFound });
  }

  if (application.userID !== req.userId) {
    return res.status(403).json({ error: COPIES.forbidden });
  }

  return res.status(200).json({ application });
}

export async function getMyApplications(req: AuthedRequest, res: Response) {
  const applications = await prisma.loanApplication.findMany({
    where: { userID: req.userId! },
    include: {
      offers: { include: { lender: true, payment: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.status(200).json({ applications });
}

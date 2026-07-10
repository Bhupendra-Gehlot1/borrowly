import type { Response } from "express";
import type { AuthedRequest } from "../middleware/Requireauth.middleware.js";
import { COPIES } from "../constants/index.js";
import { prisma } from "../utils/prisma.js";
import { randomUUID } from "node:crypto";

export async function acceptOffer(req: AuthedRequest, res: Response) {
  const { id: applicationId, offerId } = req.params;
  if (typeof applicationId !== "string" || !applicationId || !offerId) {
    return res.status(400).json({ error: COPIES.missingApplicationAndOffer });
  }

  const application = await prisma.loanApplication.findUnique({
    where: { id: applicationId },
    include: { offers: true },
  });

  if (!application) {
    return res.status(404).json({ error: COPIES.applicationNotFound });
  }

  if (application.userID != req.userId) {
    return res.status(403).json({ error: COPIES.forbidden });
  }

  if (application.status !== "OFFER_READY") {
    return res.status(409).json({ error: COPIES.offerNotFound });
  }

  const targetOffer = application.offers.find((offer) => offer.id === offerId);
  if (!targetOffer) {
    return res.status(404).json({ error: COPIES.offerNotFound });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.offer.update({
      where: { id: targetOffer.id },
      data: { status: "ACCEPTED" },
    });

    await tx.offer.updateMany({
      where: {
        loanApplicationId: targetOffer.loanApplicationId,
        id: { not: targetOffer.id },
      },
      data: { status: "REJECTED" },
    });

    const updatedApplication = await tx.loanApplication.update({
      where: { id: applicationId },
      data: { status: "OFFER_ACCEPTED" },
    });

    const payment = await tx.payment.create({
      data: {
        OfferId: targetOffer.id,
        status: "PENDING",
        idempotencyKey: randomUUID(),
      },
    });

    return { application: updatedApplication, payment };
  });

  return res.status(200).json(result);
}

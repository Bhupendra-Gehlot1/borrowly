import { env } from "../config/env.js";
import { Worker } from "bullmq";
import { prisma } from "../utils/prisma.js";
import { LENDER_NAMES } from "../constants/index.js";

const connection = {
  host: new URL(env.REDIS_URL).hostname,
  port: Number(new URL(env.REDIS_URL).port || 6379),
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const creditBureauWorker = new Worker(
  "credit-bureau-processing",
  async (job) => {
    const { applicationId } = job.data as { applicationId: string };

    await prisma.loanApplication.update({
      where: { id: applicationId! },
      data: { status: "UNDER_REVIEW" },
    });

    await sleep(5000);

    const application = await prisma.loanApplication.findUniqueOrThrow({
      where: { id: applicationId },
    });

    const approved = Math.random() < 0.9;

    await fetch(`${env.APP_BASE_URL}/webhooks/credit-bureau`, {
      method: "POST",
      headers: {
        "content-type": 'application/json',
        "x-webhook-secret": env.CREDIT_BUREAU_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        applicationId,
        decision: approved ? "APPROVED" : "REJECTED",
      }),
    });
  },
  { connection },
);

creditBureauWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed - application processed`);
});

creditBureauWorker.on("failed", (job, err) => {
  console.log(`Job ${job?.id} failed:`, err.message);
});

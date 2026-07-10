import { Router } from "express";
import { postCreditBureauWebhook } from "../webhooks/creditBureau.webhook.js";
import { postPaymentWebhook } from "../webhooks/payment.webhook.js";

const router = Router();

router.post("/credit-bureau", postCreditBureauWebhook);
router.post("/payment", postPaymentWebhook);

export default router;

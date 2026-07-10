import { Router } from "express";
import { simulatePaymentGateway } from "../controller/payment.controller.js";

const router = Router();

router.post("/simulate", simulatePaymentGateway);

export default router;

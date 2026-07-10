import { Router } from "express";
import {
  getApplication,
  getMyApplications,
  postApplication,
} from "../controller/application.controller.js";
import { requireAuth } from "../middleware/Requireauth.middleware.js";
import { acceptOffer } from "../controller/acceptOffer.controller.js";

const router = Router();

router.post("/", requireAuth, postApplication);
router.get("/", requireAuth, getMyApplications);
router.get("/:id", requireAuth, getApplication);
router.post("/:id/offers/:offerId/accept", requireAuth, acceptOffer);

export default router;

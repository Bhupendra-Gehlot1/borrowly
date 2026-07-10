import { Router } from "express";

const router = Router();

router.get("/", (req, res) => {
  return res.json({
    success: true,
    message: "borrowly is working fine bro!",
    timestamp: new Date().toISOString(),
  });
});

export default router;

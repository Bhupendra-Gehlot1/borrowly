import { Router } from "express";
import {
  postAuthLogin,
  postAuthLogout,
  PostAuthRefresh,
  postAuthRegister,
} from "../controller/auth.controller.js";

const router = Router();

router.post("/register", postAuthRegister);
router.post("/login", postAuthLogin);
router.post("/refresh", PostAuthRefresh);
router.post("/logout", postAuthLogout);

export default router;

import { Router } from "express";
import {
  register,
  login,
  getMe,
  updateMe,
} from "./auth.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);

router.get("/me", authenticate, getMe);
router.patch("/me", authenticate, updateMe);

export default router;
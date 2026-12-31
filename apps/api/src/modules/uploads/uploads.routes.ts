import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  handleUploadError,
  uploadImageController,
  uploadImageMiddleware,
} from "./uploads.controller.js";

const router = Router();

router.use(authenticate);

router.post(
  "/image",
  uploadImageMiddleware,
  handleUploadError,
  uploadImageController,
);

export default router;

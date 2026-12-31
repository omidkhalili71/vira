import type { NextFunction, Response } from "express";
import multer from "multer";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import {
  isAllowedImageType,
  processAndSaveImage,
} from "./uploads.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedImageType(file.mimetype)) {
      cb(new Error("INVALID_IMAGE_TYPE"));
      return;
    }

    cb(null, true);
  },
});

export const uploadImageMiddleware = upload.single("image");

export function handleUploadError(
  error: unknown,
  _req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        message: "Image is too large (max 10MB)",
      });
    }

    return res.status(400).json({ message: "Invalid upload" });
  }

  if (error instanceof Error && error.message === "INVALID_IMAGE_TYPE") {
    return res.status(400).json({
      message: "Only JPEG, PNG, WebP or GIF images are allowed",
    });
  }

  return next(error);
}

export async function uploadImageController(req: AuthRequest, res: Response) {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: "Image file is required" });
  }

  try {
    const url = await processAndSaveImage(file.buffer);

    return res.status(201).json({ url });
  } catch (error) {
    console.error("Image upload error:", error);

    return res.status(500).json({ message: "Could not process image" });
  }
}

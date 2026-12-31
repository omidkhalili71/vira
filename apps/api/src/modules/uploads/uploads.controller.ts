import type { NextFunction, Response } from "express";
import multer from "multer";
import type { AuthRequest } from "../../middlewares/auth.middleware.js";
import {
  isAllowedAudioType,
  isAllowedImageType,
  processAndSaveImage,
  saveAudio,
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

const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedAudioType(file.mimetype)) {
      cb(new Error("INVALID_AUDIO_TYPE"));
      return;
    }

    cb(null, true);
  },
});

export const uploadImageMiddleware = upload.single("image");
export const uploadAudioMiddleware = uploadAudio.single("audio");

export function handleUploadError(
  error: unknown,
  _req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "File is too large" });
    }

    return res.status(400).json({ message: "Invalid upload" });
  }

  if (error instanceof Error && error.message === "INVALID_IMAGE_TYPE") {
    return res.status(400).json({
      message: "Only JPEG, PNG, WebP or GIF images are allowed",
    });
  }

  if (error instanceof Error && error.message === "INVALID_AUDIO_TYPE") {
    return res.status(400).json({
      message: "Only WebM, OGG, MP4, MP3, WAV or AAC audio is allowed",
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

export async function uploadAudioController(req: AuthRequest, res: Response) {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: "Audio file is required" });
  }

  try {
    const url = await saveAudio(file.buffer, file.mimetype);

    return res.status(201).json({ url });
  } catch (error) {
    console.error("Audio upload error:", error);

    return res.status(500).json({ message: "Could not save audio" });
  }
}

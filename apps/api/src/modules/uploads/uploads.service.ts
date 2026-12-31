import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

export const uploadsDir = path.resolve(process.cwd(), "uploads");

// کوچک‌سازی عکس با حفظ کیفیت ظاهری و تبدیل به WebP
export async function processAndSaveImage(buffer: Buffer) {
  await mkdir(uploadsDir, { recursive: true });

  const filename = `${randomUUID()}.webp`;

  await sharp(buffer)
    .rotate()
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toFile(path.join(uploadsDir, filename));

  return `/uploads/${filename}`;
}

function baseMimeType(mimetype: string) {
  return mimetype.split(";")[0].trim().toLowerCase();
}

export function isAllowedImageType(mimetype: string) {
  return [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ].includes(baseMimeType(mimetype));
}

const audioExtensions: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/aac": "aac",
};

export function isAllowedAudioType(mimetype: string) {
  return baseMimeType(mimetype) in audioExtensions;
}

export async function saveAudio(buffer: Buffer, mimetype: string) {
  await mkdir(uploadsDir, { recursive: true });

  const filename = `${randomUUID()}.${audioExtensions[baseMimeType(mimetype)]}`;

  await writeFile(path.join(uploadsDir, filename), buffer);

  return `/uploads/${filename}`;
}

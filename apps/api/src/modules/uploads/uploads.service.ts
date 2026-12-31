import { mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

export const uploadsDir = path.resolve(process.cwd(), "uploads");

// کوچک‌سازی عکس با حفظ کیفیت ظاهری و تبدیل به WebP
export async function processAndSaveImage(buffer: Buffer) {
  await mkdir(uploadsDir, { recursive: true });

  const processed = await sharp(buffer)
    .rotate()
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();

  const filename = `${randomUUID()}.webp`;

  await sharp(processed).toFile(path.join(uploadsDir, filename));

  return `/uploads/${filename}`;
}

export function isAllowedImageType(mimetype: string) {
  return [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ].includes(mimetype);
}

import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const ROOT = path.join(process.cwd(), "storage");

const ALLOWED = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const MAX_BYTES = 8 * 1024 * 1024;

export function assertSafeUpload(mimeType: string, sizeBytes: number) {
  if (!ALLOWED.has(mimeType)) {
    throw new Error("Lloji i skedarit nuk lejohet.");
  }
  if (sizeBytes > MAX_BYTES) {
    throw new Error("Skedari është shumë i madh (maks. 8MB).");
  }
}

export async function saveFile(buffer: Buffer, mimeType: string, originalName: string) {
  assertSafeUpload(mimeType, buffer.byteLength);
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, "") || ".bin";
  const key = `${new Date().getUTCFullYear()}/${randomUUID()}${ext}`;
  const full = path.join(ROOT, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buffer);
  return key;
}

export async function readStoredFile(key: string) {
  if (key.includes("..") || path.isAbsolute(key)) {
    throw new Error("FORBIDDEN");
  }
  const full = path.join(ROOT, key);
  return readFile(full);
}

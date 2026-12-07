/**
 * SERVICE LAYER — Kiểm định chữ ký tệp ảnh và chuẩn hóa ảnh tải lên sang WebP an toàn.
 * Tách xử lý nhị phân & `sharp` ra khỏi HTTP Controllers (`ProfileHubController`, `ChatbotController`).
 */
import "server-only";
import sharp from "sharp";
import {
  isChatImageMime,
  matchesChatImageSignature,
  MAX_CHAT_IMAGE_BYTES,
  type ChatImageInput,
} from "../domain/chat-image";
import { MAX_AVATAR_BYTES } from "../domain/profile-hub";

export type AvatarImageResult =
  | { ok: true; dataUrl: string }
  | { ok: false; status: 400 | 413; message: string };

export type ChatImageResult =
  | { ok: true; imageInput: ChatImageInput }
  | { ok: false; status: 400 | 413; message: string };

export async function processAvatarUploadFile(file: unknown): Promise<AvatarImageResult> {
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, status: 400, message: "Chưa chọn ảnh đại diện." };
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return { ok: false, status: 413, message: "Ảnh đại diện vượt quá giới hạn 2 MB." };
  }
  if (!isChatImageMime(file.type)) {
    return { ok: false, status: 400, message: "Chỉ hỗ trợ định dạng JPG, PNG hoặc WebP." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesChatImageSignature(bytes, file.type)) {
    return { ok: false, status: 400, message: "Nội dung tệp ảnh không hợp lệ." };
  }

  try {
    const webpBuf = await sharp(bytes, { limitInputPixels: 25_000_000, failOn: "error" })
      .rotate()
      .resize({ width: 256, height: 256, fit: "cover", position: "center" })
      .webp({ quality: 82 })
      .toBuffer();
    return { ok: true, dataUrl: `data:image/webp;base64,${webpBuf.toString("base64")}` };
  } catch {
    return { ok: false, status: 400, message: "Không đọc được ảnh này. Hãy chọn tệp khác." };
  }
}

export async function processChatUploadFile(file: unknown): Promise<ChatImageResult> {
  if (
    !(file instanceof File) ||
    !isChatImageMime(file.type) ||
    file.size === 0 ||
    file.size > MAX_CHAT_IMAGE_BYTES
  ) {
    return { ok: false, status: 400, message: "Chỉ nhận ảnh JPG, PNG hoặc WebP dưới 3 MB." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesChatImageSignature(bytes, file.type)) {
    return { ok: false, status: 400, message: "Tệp ảnh không hợp lệ." };
  }

  let normalized: Buffer;
  try {
    normalized = await sharp(bytes, { limitInputPixels: 40_000_000, failOn: "error" })
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return { ok: false, status: 400, message: "Không đọc được ảnh này. Hãy chọn ảnh khác." };
  }

  if (normalized.byteLength > MAX_CHAT_IMAGE_BYTES) {
    return { ok: false, status: 413, message: "Ảnh sau xử lý vẫn quá lớn. Hãy chọn ảnh khác." };
  }

  return {
    ok: true,
    imageInput: {
      mime: "image/webp",
      dataUrl: `data:image/webp;base64,${normalized.toString("base64")}`,
    },
  };
}

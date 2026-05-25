import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ImageLeadInput, Lead, LeadImageAsset, LeadInput } from "../shared/types";
import { resolveDbPath } from "./db";

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

interface LeadWriter {
  createLead(input: LeadInput): Lead;
}

interface ImageBytes {
  bytes: Buffer;
  mimeType?: string;
  originalUrl?: string;
  originalFilename?: string;
}

export interface StoreImageAssetInput extends ImageBytes {
  filename?: string;
  capturedAt?: string;
}

export function resolveLeadAssetRoot(): string {
  return process.env.SPA_ASSET_DIR || path.join(path.dirname(resolveDbPath()), "lead-assets");
}

export function resolveLeadImageDir(): string {
  return path.join(resolveLeadAssetRoot(), "images");
}

export async function captureImageLead(store: LeadWriter, input: ImageLeadInput): Promise<Lead> {
  const sourceCount = [input.image_url, input.file_path, input.content_base64].filter((value) => Boolean(value?.trim())).length;
  if (sourceCount !== 1) {
    throw new Error("Provide exactly one image_url, file_path, or content_base64.");
  }

  const image = await readImageInput(input);
  const asset = await storeImageAsset({ ...image, filename: input.filename });

  const title = input.caption?.trim() || image.originalFilename || image.originalUrl || "Image lead";
  const source = input.source?.trim() || "macos-service:image";

  return store.createLead({
    content: buildImageLeadContent(title, asset),
    source,
    summary: input.summary?.trim() || input.caption?.trim() || `Image lead: ${title}`,
    status: "inbox",
    project: input.project,
    topics: input.topics,
    knowledge_tags: mergeTags(input.knowledge_tags ?? [], ["image", "visual-signal"]),
    classification_tags: input.classification_tags,
    meta: {
      ...input.meta,
      modality: "image",
      source_channel: source,
      asset,
      attachments: [asset]
    }
  });
}

export async function storeImageAsset(input: StoreImageAssetInput): Promise<LeadImageAsset> {
  if (input.bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(`Image is too large. Max size is ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB.`);
  }

  const mimeType = normalizeImageMimeType(input.mimeType, input.bytes, input.filename || input.originalFilename);
  if (!mimeType) {
    throw new Error("Input is not a supported image.");
  }

  const now = input.capturedAt ?? new Date().toISOString();
  const hash = createHash("sha256").update(input.bytes).digest("hex");
  const extension = extensionForMimeType(mimeType);
  const datePath = now.slice(0, 10).replaceAll("-", "/");
  const safeBase = safeFilenameBase(input.filename || input.originalFilename || "image");
  const storedFilename = `${safeBase}-${hash.slice(0, 12)}.${extension}`;
  const relativePath = path.posix.join(datePath, storedFilename);
  const destination = path.join(resolveLeadImageDir(), ...relativePath.split("/"));
  fs.mkdirSync(path.dirname(destination), { recursive: true });

  if (!fs.existsSync(destination)) {
    fs.writeFileSync(destination, input.bytes);
  }

  return {
    kind: "image",
    stored_filename: storedFilename,
    relative_path: relativePath,
    path: destination,
    mime_type: mimeType,
    byte_size: input.bytes.byteLength,
    sha256: hash,
    original_url: input.originalUrl,
    original_filename: input.originalFilename,
    captured_at: now
  };
}

function mergeTags(primary: string[], fallback: string[]): string[] {
  return [...new Set([...primary, ...fallback].map((tag) => tag.trim()).filter(Boolean))];
}

async function readImageInput(input: ImageLeadInput): Promise<ImageBytes> {
  if (input.file_path?.trim()) {
    const filePath = normalizeFilePath(input.file_path);
    return {
      bytes: fs.readFileSync(filePath),
      mimeType: mimeTypeFromExtension(filePath),
      originalFilename: input.filename || path.basename(filePath)
    };
  }

  if (input.content_base64?.trim()) {
    return {
      bytes: Buffer.from(stripDataUrlPrefix(input.content_base64), "base64"),
      mimeType: mimeTypeFromDataUrl(input.content_base64) || mimeTypeFromExtension(input.filename || ""),
      originalFilename: input.filename
    };
  }

  const imageUrl = input.image_url?.trim();
  if (!imageUrl) {
    throw new Error("Missing image input.");
  }

  if (imageUrl.startsWith("data:image/")) {
    return {
      bytes: Buffer.from(stripDataUrlPrefix(imageUrl), "base64"),
      mimeType: mimeTypeFromDataUrl(imageUrl),
      originalFilename: input.filename
    };
  }

  const url = new URL(imageUrl);
  if (url.protocol === "file:") {
    const filePath = fileURLToPath(url);
    return {
      bytes: fs.readFileSync(filePath),
      mimeType: mimeTypeFromExtension(filePath),
      originalUrl: imageUrl,
      originalFilename: input.filename || path.basename(filePath)
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Unsupported image URL protocol: ${url.protocol}`);
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": "SPA/1.0 image-lead-capture"
    }
  });
  if (!response.ok) {
    throw new Error(`Image download failed: HTTP ${response.status}`);
  }

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_IMAGE_BYTES) {
    throw new Error(`Image is too large. Max size is ${Math.round(MAX_IMAGE_BYTES / 1024 / 1024)}MB.`);
  }

  return {
    bytes: Buffer.from(await response.arrayBuffer()),
    mimeType: response.headers.get("content-type") || undefined,
    originalUrl: imageUrl,
    originalFilename: input.filename || filenameFromUrl(url)
  };
}

function normalizeFilePath(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("file:")) return fileURLToPath(trimmed);
  return path.resolve(trimmed);
}

function buildImageLeadContent(title: string, asset: LeadImageAsset): string {
  const source = asset.original_url || asset.original_filename || asset.stored_filename;
  return [`Image lead: ${title}`, `Stored image: ${asset.relative_path}`, `Source: ${source}`].join("\n");
}

function normalizeImageMimeType(input: string | undefined, bytes: Buffer, filename?: string): string | undefined {
  const cleaned = input?.split(";")[0]?.trim().toLowerCase();
  if (cleaned?.startsWith("image/")) return cleaned;
  return mimeTypeFromMagicBytes(bytes) || mimeTypeFromExtension(filename || "");
}

function mimeTypeFromMagicBytes(bytes: Buffer): string | undefined {
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 6).toString("ascii") === "GIF87a" || bytes.subarray(0, 6).toString("ascii") === "GIF89a") return "image/gif";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (bytes.subarray(0, 4).toString("hex") === "49492a00" || bytes.subarray(0, 4).toString("hex") === "4d4d002a") return "image/tiff";
  if (bytes.subarray(0, 2).toString("ascii") === "BM") return "image/bmp";
  return undefined;
}

function mimeTypeFromExtension(filename: string): string | undefined {
  const extension = path.extname(filename).toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".gif") return "image/gif";
  if (extension === ".webp") return "image/webp";
  if (extension === ".tif" || extension === ".tiff") return "image/tiff";
  if (extension === ".bmp") return "image/bmp";
  return undefined;
}

function extensionForMimeType(mimeType: string): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/gif") return "gif";
  if (mimeType === "image/webp") return "webp";
  if (mimeType === "image/tiff") return "tiff";
  if (mimeType === "image/bmp") return "bmp";
  return "img";
}

function filenameFromUrl(url: URL): string | undefined {
  const basename = path.basename(decodeURIComponent(url.pathname));
  return basename && basename !== "/" ? basename : undefined;
}

function safeFilenameBase(filename: string): string {
  const parsed = path.parse(filename);
  const base = (parsed.name || filename)
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "image";
}

function stripDataUrlPrefix(value: string): string {
  return value.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
}

function mimeTypeFromDataUrl(value: string): string | undefined {
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  return match?.[1]?.toLowerCase();
}

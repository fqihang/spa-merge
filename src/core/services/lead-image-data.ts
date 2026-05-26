import fs from "node:fs";
import type { Lead } from "../../shared/types";

export function isImageLead(lead?: Lead): boolean {
  return readLeadAsset(lead)?.kind === "image" || lead?.meta.modality === "image";
}

export function readLeadAsset(lead?: Lead): Record<string, unknown> | undefined {
  const asset = lead?.meta.asset;
  return asset && typeof asset === "object" && !Array.isArray(asset) ? (asset as Record<string, unknown>) : undefined;
}

export function readLeadImageDataUrl(lead: Lead): string | undefined {
  const asset = readLeadAsset(lead);
  if (!asset || asset.kind !== "image" || typeof asset.path !== "string") return undefined;
  const mimeType = typeof asset.mime_type === "string" ? asset.mime_type : "image/png";
  try {
    const bytes = fs.readFileSync(asset.path);
    return `data:${mimeType};base64,${bytes.toString("base64")}`;
  } catch {
    return undefined;
  }
}

export function describeLeadAssetForPrompt(lead: Lead): string {
  const asset = readLeadAsset(lead);
  if (!asset) return "none";
  const filename =
    typeof asset.original_filename === "string"
      ? asset.original_filename
      : typeof asset.stored_filename === "string"
        ? asset.stored_filename
        : "";
  const mimeType = typeof asset.mime_type === "string" ? asset.mime_type : "unknown";
  const byteSize = typeof asset.byte_size === "number" ? `${asset.byte_size} bytes` : "unknown size";
  return `${filename || "image"} (${mimeType}, ${byteSize})`;
}

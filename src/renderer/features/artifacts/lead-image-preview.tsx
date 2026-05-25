import type { Lead } from "../../types";
import { formatBytes } from "../../utils/display";
import { buildLeadImageUrl, getLeadImageAsset, getLeadImagePlaceholder } from "../../utils/lead-utils";

export function LeadImagePreview({ lead, apiBase, mode }: { lead: Lead; apiBase: string; mode: "thumbnail" | "detail" }) {
  const asset = getLeadImageAsset(lead);
  if (!asset || !apiBase) {
    const placeholder = mode === "detail" ? getLeadImagePlaceholder(lead) : undefined;
    return placeholder ? <div className="lead-image-placeholder">{placeholder}</div> : null;
  }

  const src = buildLeadImageUrl(apiBase, asset.relativePath);
  if (mode === "thumbnail") {
    return <img className="lead-row-image" src={src} alt={asset.label} loading="lazy" />;
  }

  return (
    <figure className="lead-image-preview">
      <img src={src} alt={asset.label} />
      <figcaption>
        <span>{asset.label}</span>
        {asset.byteSize ? <span>{formatBytes(asset.byteSize)}</span> : null}
      </figcaption>
    </figure>
  );
}

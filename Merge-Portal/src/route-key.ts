export const mergePortalRouteKeyPrefix = "merge-t-";

export function createMergePortalRouteKey(topicGroupKey: string, memberKey: string): string {
  const topicParts = topicGroupKey
    .split(".")
    .map((part) => slugRoutePart(part))
    .filter(Boolean);
  if (topicParts.length === 1) topicParts.push(topicParts[0]);
  return `${mergePortalRouteKeyPrefix}${topicParts.join("-")}-${slugRoutePart(memberKey)}`;
}

export function isMergePortalRouteKey(value: string): boolean {
  return /^merge-t-[a-z0-9][a-z0-9-]*(?:-[a-z0-9][a-z0-9-]*){2,}$/i.test(value.trim());
}

function slugRoutePart(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[._\s]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!slug) throw new Error("Route key segment cannot be empty.");
  return slug;
}

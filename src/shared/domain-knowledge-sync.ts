export type DomainKnowledgeSyncFilterInput = {
  ongoingTopicKeys: string[];
  recentPeriodLabels: string[];
};

export type SyncedKnowledgeFileInput = {
  filePath: string;
  repoUrl: string;
  gitCommit: string;
  syncedAt: string;
  productLineKey: string;
  domainKey: string;
};

export type SyncedKnowledgeFileProvenance = {
  sourceScope: "domain_git_repo";
  repoUrl: string;
  gitCommit: string;
  filePath: string;
  syncedAt: string;
  productLineKey: string;
  domainKey: string;
  topicKey?: string;
};

export function filterDomainKnowledgeFilesForSpa(
  filePaths: string[],
  input: DomainKnowledgeSyncFilterInput
): string[] {
  return filePaths
    .filter((filePath) => !filePath.startsWith("archive/"))
    .filter((filePath) => {
      if (filePath === "index.md") {
        return true;
      }

      if (filePath.startsWith("domain-memory/")) {
        return true;
      }

      const topicKey = topicKeyFromRepoPath(filePath);
      if (topicKey == null || !input.ongoingTopicKeys.includes(topicKey)) {
        return false;
      }

      if (filePath.includes("/current/")) {
        return true;
      }

      const period = periodFromRepoPath(filePath);
      return period != null && input.recentPeriodLabels.includes(period);
    });
}

export function mapSyncedKnowledgeFileProvenance(
  input: SyncedKnowledgeFileInput
): SyncedKnowledgeFileProvenance {
  return {
    sourceScope: "domain_git_repo",
    repoUrl: input.repoUrl,
    gitCommit: input.gitCommit,
    filePath: input.filePath,
    syncedAt: input.syncedAt,
    productLineKey: input.productLineKey,
    domainKey: input.domainKey,
    topicKey: topicKeyFromRepoPath(input.filePath)
  };
}

function topicKeyFromRepoPath(filePath: string): string | undefined {
  const parts = filePath.split("/");
  if (parts[0] !== "topics" || parts[1] == null) {
    return undefined;
  }

  const keyParts = [parts[1]];
  for (let index = 2; index < parts.length; index += 1) {
    if (parts[index] === "subtopics" && parts[index + 1] != null) {
      keyParts.push(parts[index + 1]);
      index += 1;
      continue;
    }

    if (parts[index] === "current" || parts[index] === "history") {
      break;
    }
  }

  return keyParts.join(".");
}

function periodFromRepoPath(filePath: string): string | undefined {
  const parts = filePath.split("/");
  const historyIndex = parts.indexOf("history");
  if (historyIndex < 0) {
    return undefined;
  }
  return parts[historyIndex + 1];
}

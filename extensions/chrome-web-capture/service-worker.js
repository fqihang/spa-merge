const MENU_PAGE_ID = "save-page-to-spa";
const MENU_SELECTION_ID = "save-selection-to-spa";
const MENU_IMAGE_ID = "send-image-to-spa";
const DEFAULT_API_BASE = "http://127.0.0.1:37621";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_PAGE_ID,
      title: "Save page to SPA",
      contexts: ["page"]
    });
    chrome.contextMenus.create({
      id: MENU_SELECTION_ID,
      title: "Save selected text to SPA",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: MENU_IMAGE_ID,
      title: "Send image to SPA",
      contexts: ["image"]
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_PAGE_ID) {
    void savePageToSpa(tab, info).catch(handleCaptureError);
    return;
  }
  if (info.menuItemId === MENU_SELECTION_ID) {
    void saveSelectionToSpa(info, tab).catch(handleCaptureError);
    return;
  }
  if (info.menuItemId === MENU_IMAGE_ID) {
    void sendImageToSpa(info, tab).catch(handleCaptureError);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "save-current-page") return false;

  void getActiveTab()
    .then((tab) => savePageToSpa(tab))
    .then((lead) => sendResponse({ ok: true, lead }))
    .catch((error) => {
      console.error("[SPA Web Capture]", error);
      void showBadge("ERR", "#b64234");
      sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
    });
  return true;
});

async function savePageToSpa(tab, info = {}) {
  const pageUrl = info.pageUrl || tab?.url;
  if (!pageUrl) throw new Error("Missing page URL.");

  const title = tab?.title?.trim() || pageUrl;
  const lead = await createTextLead({
    content: [`Saved webpage: ${title}`, pageUrl].join("\n"),
    source: "chrome-extension:page",
    summary: `Webpage: ${title}`,
    knowledge_tags: ["webpage", "bookmark"],
    meta: {
      modality: "webpage",
      source_channel: "chrome-extension",
      page_url: pageUrl,
      page_title: tab?.title,
      frame_url: info.frameUrl
    }
  });
  await showBadge("OK", "#1f6f5b");
  return lead;
}

async function saveSelectionToSpa(info, tab) {
  const text = info.selectionText?.trim();
  if (!text) throw new Error("Missing selected text.");

  const pageUrl = info.pageUrl || tab?.url;
  const title = tab?.title?.trim() || pageUrl || "Chrome";
  const lead = await createTextLead({
    content: text,
    source: "chrome-extension:text",
    summary: summarizeText(text, "Selected text"),
    knowledge_tags: ["web-clip", "text-selection"],
    meta: {
      modality: "text",
      source_channel: "chrome-extension",
      page_url: pageUrl,
      page_title: title,
      frame_url: info.frameUrl,
      selection_text: text,
      selection_length: text.length
    }
  });
  await showBadge("OK", "#1f6f5b");
  return lead;
}

async function sendImageToSpa(info, tab) {
  const imageUrl = info.srcUrl;
  if (!imageUrl) throw new Error("Missing image URL.");

  try {
    const apiBase = await getApiBase();
    const response = await fetch(`${apiBase}/leads/image`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        image_url: imageUrl,
        source: "chrome-extension:image",
        caption: buildImageCaption(tab),
        meta: {
          source_channel: "chrome-extension",
          page_url: info.pageUrl || tab?.url,
          page_title: tab?.title,
          frame_url: info.frameUrl,
          link_url: info.linkUrl
        }
      })
    });

    const lead = await readJsonResponse(response);
    await showBadge("OK", "#1f6f5b");
    return lead;
  } catch (error) {
    console.error("[SPA Web Capture]", error);
    await showBadge("ERR", "#b64234");
    throw error;
  }
}

async function createTextLead(input) {
  try {
    const apiBase = await getApiBase();
    const response = await fetch(`${apiBase}/leads`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        status: "inbox",
        ...input
      })
    });
    return await readJsonResponse(response);
  } catch (error) {
    console.error("[SPA Web Capture]", error);
    await showBadge("ERR", "#b64234");
    throw error;
  }
}

async function handleCaptureError(error) {
  console.error("[SPA Web Capture]", error);
  await showBadge("ERR", "#b64234");
}

async function readJsonResponse(response) {
  const body = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new Error(body?.error || `SPA request failed: ${response.status}`);
  }
  return body;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) throw new Error("No active tab.");
  return tab;
}

async function getApiBase() {
  const stored = await chrome.storage.sync.get({ apiBase: DEFAULT_API_BASE });
  return String(stored.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
}

function buildImageCaption(tab) {
  const title = tab?.title?.trim();
  return title ? `Image from ${title}` : "Image from Chrome";
}

function summarizeText(text, fallback) {
  const firstLine = text.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
  if (!firstLine) return fallback;
  return firstLine.length <= 96 ? firstLine : `${firstLine.slice(0, 94)}...`;
}

async function showBadge(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: "" });
  }, 2200);
}

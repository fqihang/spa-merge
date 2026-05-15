const MENU_ID = "send-image-to-spa";
const DEFAULT_API_BASE = "http://127.0.0.1:37621";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Send image to SPA",
      contexts: ["image"]
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  void sendImageToSpa(info, tab);
});

async function sendImageToSpa(info, tab) {
  const imageUrl = info.srcUrl;
  if (!imageUrl) {
    await showBadge("ERR", "#b64234");
    return;
  }

  try {
    const apiBase = await getApiBase();
    const payload = {
      image_url: imageUrl,
      source: "chrome-extension:image",
      caption: buildCaption(tab),
      meta: {
        source_channel: "chrome-extension",
        page_url: tab?.url,
        page_title: tab?.title,
        frame_url: info.frameUrl,
        link_url: info.linkUrl,
        selection_text: info.selectionText
      }
    };

    const response = await fetch(`${apiBase}/leads/image`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => undefined);
      throw new Error(error?.error || `SPA request failed: ${response.status}`);
    }

    await showBadge("OK", "#1f6f5b");
  } catch (error) {
    console.error("[SPA Image Capture]", error);
    await showBadge("ERR", "#b64234");
  }
}

async function getApiBase() {
  const stored = await chrome.storage.sync.get({ apiBase: DEFAULT_API_BASE });
  return String(stored.apiBase || DEFAULT_API_BASE).replace(/\/+$/, "");
}

function buildCaption(tab) {
  const title = tab?.title?.trim();
  return title ? `Image from ${title}` : "Image from Chrome";
}

async function showBadge(text, color) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: "" });
  }, 2200);
}

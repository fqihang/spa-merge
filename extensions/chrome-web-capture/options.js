const DEFAULT_API_BASE = "http://127.0.0.1:37621";
const form = document.querySelector("#options-form");
const input = document.querySelector("#api-base");
const status = document.querySelector("#status");

void chrome.storage.sync.get({ apiBase: DEFAULT_API_BASE }).then((stored) => {
  input.value = stored.apiBase || DEFAULT_API_BASE;
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const apiBase = input.value.trim().replace(/\/+$/, "") || DEFAULT_API_BASE;
  void chrome.storage.sync.set({ apiBase }).then(() => {
    status.textContent = "Saved";
    window.setTimeout(() => {
      status.textContent = "";
    }, 1600);
  });
});

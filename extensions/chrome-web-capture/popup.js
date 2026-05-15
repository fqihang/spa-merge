const button = document.querySelector("#save-page");
const status = document.querySelector("#status");

button.addEventListener("click", () => {
  button.disabled = true;
  status.textContent = "Saving...";

  chrome.runtime.sendMessage({ type: "save-current-page" }, (response) => {
    button.disabled = false;
    if (response?.ok) {
      status.textContent = "Saved to SPA Inbox";
      return;
    }
    status.textContent = response?.error || "Save failed";
  });
});

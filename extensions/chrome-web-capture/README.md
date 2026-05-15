# SPA Web Capture Chrome Extension

Adds Chrome capture actions that save webpages, selected text, and images to SPA Inbox as Leads.

## Install For Local Testing

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select this folder:

```txt
extensions/chrome-web-capture
```

## Use

Make sure SPA core is running on:

```txt
http://127.0.0.1:37621
```

Then use one of these actions:

- Click the extension icon, then `Save current page`.
- Right-click any page and choose `Save page to SPA`.
- Select text, right-click, and choose `Save selected text to SPA`.
- Right-click an image and choose `Send image to SPA`.

The extension shows a short `OK` or `ERR` badge on its toolbar icon after sending.

## Options

The default API base is:

```txt
http://127.0.0.1:37621
```

Use the extension options page if SPA is running on a different local port.

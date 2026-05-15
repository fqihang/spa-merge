# SPA Image Capture Chrome Extension

Adds a Chrome image context-menu action that sends the selected image URL to the local SPA Inbox as an image Lead.

## Install For Local Testing

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select this folder:

```txt
extensions/chrome-image-lead
```

## Use

1. Make sure SPA core is running on `http://127.0.0.1:37621`.
2. Right-click an image in Chrome.
3. Choose `Send image to SPA`.
4. Open SPA Inbox and check the new image Lead.

The extension shows a short `OK` or `ERR` badge on its toolbar icon after sending.

## Options

The default API base is:

```txt
http://127.0.0.1:37621
```

Use the extension options page if SPA is running on a different local port.

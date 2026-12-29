# Fokus-Blocker

**Block distracting sites in your browser.** A small extension for Chrome, Brave, and Edge. Your blocklist stays in your browser profile. No account, backend, or telemetry.

<p align="center">
  <img src="docs/popup.png" width="340" alt="The German Fokus-Blocker popup with one example domain on the blocklist">
</p>

## Quick start

1. On GitHub, choose **Code → Download ZIP** and extract it. Keep the extracted folder somewhere permanent.
2. Open the extensions page: `chrome://extensions`, `brave://extensions`, or `edge://extensions`.
3. Turn on **Developer mode**, click **Load unpacked**, and select the extracted folder that contains `manifest.json`.
4. Open **Fokus-Blocker**, enter `youtube.com`, and click **Sperren** (Block). On your next visit, your browser should show a blocked-page error.

There is no build step. The popup is in German. To unblock a site, click **Entfernen** (Remove) next to it. To uninstall, remove Fokus-Blocker from the browser’s extensions page.

## What gets blocked

- Adding `example.com` blocks top-level HTTP and HTTPS visits to that domain and its subdomains. Pasting a URL ignores its path, query, and port. A leading `www.` is normally removed.
- Embedded content on other sites is unaffected. Open tabs are not closed; the block applies on navigation or reload.
- Rules apply in the browser profile where you add them. Private windows are not covered by default. You can disable or remove the extension at any time.

## Privacy

Fokus-Blocker uses only the `declarativeNetRequest` permission. The browser stores and enforces the rules locally. The extension does not read page contents or browsing history, and it sends no data over the network.

## Test

With Node.js 22 or newer, run:

```sh
node --test tests/domain.test.js
```

Blocking and removal were tested in Chrome on Linux. Rules surviving a restart were verified in Chrome for Testing. Brave and Edge are supported targets but were not tested separately.

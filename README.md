<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img alt="Fokus-Blocker" src="docs/logo-light.svg" width="480">
  </picture>
</h1>

<p align="center">
  <b>Block distracting sites in Chrome, Brave, and Edge.</b><br>
  Local blocklist. No account, server, or tracking.
</p>

<p align="center">
  <img src="docs/popup.png" width="340" alt="Fokus-Blocker popup with an example domain blocked">
</p>

## Quick start

1. Choose **Code → Download ZIP**, then extract it.
2. Open `chrome://extensions`, `brave://extensions`, or `edge://extensions`. Enable **Developer mode**, click **Load unpacked**, and select the folder containing `manifest.json`.
3. Open Fokus-Blocker, enter a domain, and click **Block**. Click **Remove** to undo it.

Blocks the domain and its subdomains on navigation or reload. Embeds are unaffected. No build step.

**Tests:** `node --test tests/domain.test.js` (Node.js 22+).

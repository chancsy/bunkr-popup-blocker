# Bunkr popup blocker

A userscript that stops Bunkr pages from opening ad tabs when you click, and removes the invisible ad layer over the video player.

This file covers what the script does, setup and testing. Release notes are in [CHANGELOG.md](CHANGELOG.md).

## What it does

On Bunkr file and album pages (`bunkr.cr` and the other Bunkr domains listed as `@match` lines in the script header):

- **No click popups.** Without the script, the first click anywhere on a page opens an ad tab, and later clicks open more after a cooldown. With it, clicks do what you clicked on and nothing else.
- **No invisible overlay on the video.** The ad network places a transparent box over the player to catch your click. The script removes it, so the first click goes to the player.
- **Ad scripts don't load.** Only scripts from the site and its media/player hosts run. Everything else, including the ad network's rotating throwaway domains, is blocked before it loads.
- **Real links still work.** Links you click yourself open normally, including ones to other sites. Only clicks that a script fakes are blocked.

With Chrome's console set to show **Verbose** messages, you can see what it blocked, for example:

```
[popblock] script blocked: //acquiredeceasedundress.com/bn.js
[popblock] script blocked: inline ad loader
```

### What it doesn't do (yet)

- **Other sites.** It only runs on Bunkr domains. For everything else, use a full blocker such as [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home).
- **New Bunkr domains.** Bunkr moves between domains. If it moves to one that isn't in the header's `@match` lines, the script doesn't run there: add a line such as `// @match        *://*.bunkr.new/*`. (A wildcard top-level domain isn't possible in `@match`, and a regex `@include` makes Tampermonkey inject into every site.)
- **New script hosts.** If Bunkr moves its player or media to a new domain that isn't in the allowlist, that script is blocked too and the page may break. See [Limitations](#security-notes--limitations).
- **Redirects in the current tab.** It blocks new tabs and windows, not an ad that changes the current page's address (none seen on Bunkr so far).

## How it works

The script runs before any of the page's own scripts (`@run-at document-start`) and:

1. Replaces `window.open` with a version that opens nothing, and locks it so ad scripts can't put theirs back. It does the same inside iframes, because ad scripts take a clean `window.open` from a hidden iframe.
2. Blocks scripted clicks (`a.click()`, `dispatchEvent`) on links to other sites.
3. Only lets `<script>` tags load from allowed hosts (the `ALLOW` regex at the top of the script) and drops the known obfuscated inline ad loaders (`BAD_INLINE`).
4. Hides elements marked `data-cl-overlay` and removes transparent full-size boxes with a high `z-index` added straight to `<body>`.

## Layout

| Path | What it is |
|---|---|
| `bunkr-popup-blocker.user.js` | The userscript |
| `CHANGELOG.md` | Release notes (current: 0.1.1) |

## Requirements

| What | Version / notes |
|---|---|
| Chrome (or another Chromium browser) | Recent version. Firefox should work too (it has an extra hook, `beforescriptexecute`), but is untested. |
| [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) | Any current version. Violentmonkey is untested. On recent Chrome, also turn on **Allow User Scripts** in `chrome://extensions` → Tampermonkey → **Details**, or no userscript runs. |

## Setup

1. Install [Tampermonkey](https://www.tampermonkey.net/) and turn on **Allow User Scripts** (`chrome://extensions` → Tampermonkey → **Details**).
2. Open the script's raw URL in Chrome: [bunkr-popup-blocker.user.js](https://raw.githubusercontent.com/chancsy/bunkr-popup-blocker/main/bunkr-popup-blocker.user.js). Tampermonkey shows its install page; click **Install**.
   - Installed this way, Tampermonkey checks the same URL for new versions (`@updateURL`) and updates the script when `@version` goes up.
   - If you pasted an earlier copy by hand, delete it in the Tampermonkey **Dashboard** first, so only one copy runs.
3. Open any Bunkr file page. The Tampermonkey icon should show a **1** badge, and the menu should list **Bunkr popup / overlay blocker** as running.

If you have another popup-blocking extension, it may log `Cannot assign to read only property 'open'` in the console on Bunkr. That's harmless: this script has locked `window.open` before the extension could replace it.

## Test

| Step | Expected |
|---|---|
| Open a Bunkr file page, F12 → **Console**, set the levels drop-down to include **Verbose**, reload | Several `[popblock] script blocked: …` lines |
| Click on the page title, empty space and the video | No new tab or window opens |
| Click play | The video plays on the first click |
| Wait a minute or two, click around again | Still no new tab (the ad network's cooldown popup is blocked too) |
| Click a real link to another site on the page | It opens as normal |

## Security notes & limitations

- **No permissions.** The script uses `@grant none`: it can't make network requests or store data, and runs only on Bunkr domains.
- **The allowlist is the fragile part.** Allowed script hosts: Bunkr's own domains, `scdn.st` (thumbnails), `cdn.cr` (media and URL signing), `plyr.io` (player), Cloudflare and jsDelivr. If the page breaks (the video doesn't load, buttons stop working), look in the console for a `[popblock] script blocked:` line naming a host the site needs, and add it to `ALLOW`.
- **The inline-loader patterns can go stale.** `BAD_INLINE` matches the ad network's current inline code. If the network changes it, those loaders run again, but the scripts they try to load are still blocked by the allowlist.
- **Bunkr's own analytics** (`lv.js`, Plausible) is left alone. It doesn't open popups.

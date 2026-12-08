# Changelog

All notable changes to the Bunkr popup blocker. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions: `MAJOR.MINOR.PATCH` (the userscript's `@version`).

## [Unreleased]

## [0.1.1] - 2026-12-08

### Fixed

- Tampermonkey warnings in the header:
  - The regex `@include` (flagged as a performance issue, because Tampermonkey has to inject into every site and filter afterwards) is replaced by `@match` lines for the known Bunkr domains (`*.bunkr.cr`, `.si`, `.su`, `.ru`, `.la`, `.io`, `.ph`, `.red`, `.site`, `.fi`, `.ws`, `.is`, `.ac`, `.ax`, `.black`, `.media`, `*.bunkrr.su`, `.ru`).
  - `@inject-into page` (Violentmonkey-only, flagged as invalid) is replaced by Tampermonkey's `@sandbox JavaScript`. Violentmonkey still runs the script in the page, because it uses `@grant none`.
- Tampermonkey's linter warning "Expected { after 'for-of'": the nested loop in the MutationObserver now has braces (no behaviour change).

## [0.1.0] - 2026-12-08

First release.

### Added

- Blocks click-triggered popups and popunders: `window.open` opens nothing and is locked, also inside iframes.
- Blocks scripted clicks on links to other sites. Links you click yourself still work.
- Only lets scripts load from Bunkr and its media/player hosts; blocks the ad network's rotating domains and its known inline loaders.
- Removes the invisible click-catching overlay (`data-cl-overlay`) over the video player.
- `@updateURL` / `@downloadURL` point at this repo's raw file, so Tampermonkey installs and updates from GitHub.

### Verified

- Chrome, on a `bunkr.cr` file page, with the script injected at document start: three ad domains, four inline loaders and one tracker blocked; clicks on the title, page and video opened no tabs; the video still loaded.
- Not yet verified: running through Tampermonkey itself, album pages, Violentmonkey, Firefox.

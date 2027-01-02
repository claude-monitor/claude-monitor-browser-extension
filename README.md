# Claude Monitor

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/claude-monitor/claude-monitor-browser-extension?label=release)](https://github.com/claude-monitor/claude-monitor-browser-extension/releases/latest)
[![Chrome Web Store users](https://img.shields.io/chrome-web-store/users/bfhdcfiigpaaopklllpobkheakpigbfo?label=Chrome%20users)](https://chromewebstore.google.com/detail/bfhdcfiigpaaopklllpobkheakpigbfo?utm_source=github&utm_medium=readme)
[![Chrome Web Store rating](https://img.shields.io/chrome-web-store/rating/bfhdcfiigpaaopklllpobkheakpigbfo?label=rating)](https://chromewebstore.google.com/detail/bfhdcfiigpaaopklllpobkheakpigbfo/reviews?utm_source=github&utm_medium=readme)
[![Firefox Add-ons](https://img.shields.io/amo/users/claude-usage-meter?label=Firefox%20users)](https://addons.mozilla.org/firefox/addon/claude-usage-meter/)

**Never get cut off by a Claude usage limit again.** Claude Monitor is a free, open-source browser extension that shows your Claude usage limits live: the 5-hour session, the weekly limit and per-model caps, each with a countdown to its reset, plus desktop alerts at 80% and 95%. It works on the Free plan too.

**Install:** [Chrome Web Store](https://chromewebstore.google.com/detail/bfhdcfiigpaaopklllpobkheakpigbfo?utm_source=github&utm_medium=readme) · [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/claude-usage-meter/) · [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/ilidbhklkpefboidlfeoiiacepcefinp) · Website: [claude-monitor.com](https://claude-monitor.com/)

Manifest V3, MIT licensed, unminified: all code in this repo is exactly what runs in your browser. No account, no telemetry, and the only network requests go to claude.ai.

![Claude Monitor popup showing session, weekly and per-model usage with reset countdowns and a trend line under each bar](docs/screenshots/overview.png)

## On claude.ai, and on the Free plan

Your session and weekly limits sit right above claude.ai's chat box, in chats, projects and Claude Code on the web, so you see them while you type. In Chrome and Edge the bar is on from the start in new installs since 1.29; in Firefox, on the Free plan and in older installs it takes one click on the welcome page, in the popup or in Settings. To turn it off, click the ✕ at its right end or clear **Show a usage bar above the chat box** in Settings. When a per-model weekly cap (Fable 5, Opus, Sonnet or Claude Design) reaches your warning threshold and is fuller than the weekly limit, the bar shows that cap too, since it is the one that cuts that model off. If the bar can't find the chat box, it shows as a small pill in the bottom-right corner instead.

![The usage bar above claude.ai's chat box, showing session and weekly usage with reset times](docs/screenshots/on-page-bar.png)

It also covers the Free plan. Since August 2026 claude.ai shows no usage limits to Free accounts, and its usage endpoint returns every field empty for them. Each chat reply still carries the 5-hour and 7-day figures, so once you turn the bar on, the extension reads them from the reply and the popup, badge and alerts work on Free as well. More in the [Free plan guide](https://claude-monitor.com/claude-free-plan-usage).

On its own, the bar never looks at a reply. It updates after each one because the browser tells it when a message request finished (the address, not the content) and when the page stops changing; then the extension reads your usage again. Reading the figures attached to each reply is a second setting, **Read the figures in each reply**, off in new installs until you turn it on; the Free plan needs it, so there the two turn on together. In Chrome and Edge `scripting` is a required permission since 1.29: it adds no warning and no other site. In Firefox it is still optional, along with access to `claude.ai` pages, and turning the bar off gives `scripting` back. In Chrome, access to `claude.ai` itself stays granted, because Chrome already counts the required API permissions as access to the whole site (see [SECURITY.md](SECURITY.md)).

It displays your usage buckets:

- **Current Session**: the current 5-hour-window Claude usage percentage.
- **Weekly limit**: the weekly usage percentage across all models.
- **Per-model weekly sub-limits**: Fable, Opus, Sonnet and Claude Design weekly usage (on paid plans). Show or hide each from the **Metrics** section of the popup's options menu.
- **Daily routine runs**: included Claude Code routine runs as a `used / limit` count (on plans that include them).
- **This week by product**: how the weekly usage splits between Claude Code, chats, Cowork and the rest, as Claude reports it. Hover a row for its share of the weekly limit.
- **Paid extra credits**: spend against your monthly limit, plus your remaining prepaid balance, when your plan has them enabled.
- **Your plan**: a badge in the popup header shows your Claude subscription (e.g. *Max*).

## Usage history

Every successful refresh is recorded locally as one sample, so the popup can draw a trend line under each bar: 15% with four hours left stops looking the same as 15% reached in twenty minutes.

![The popup trend line with the hover readout, next to the history settings panel](docs/screenshots/history.png)

- Hover any curve to read the exact time and value of the sample under the cursor. It snaps to the nearest stored reading and never interpolates.
- The horizontal axis is the live reset window, so a curve never crosses a reset and never stretches a short history across the full width.
- Retention is configurable up to 30 days, with a one-click clear and export to JSON or CSV.
- A refresh that fails writes nothing. A gap in the series means the reading was unavailable, never that usage was zero, and the export keeps that distinction.
- Turn the curve off under **Trend line** in the view menu.

## Notifications

Desktop alerts fire at 80% and 95% for your session, weekly and per-model caps, once per threshold per reset window. A session, weekly limit or per-model cap that crossed the warning threshold also gets one notification when it resets, and a click on it opens a new chat. Thresholds are configurable in the settings page, and the whole feature can be turned off. The `notifications` permission is optional and requested at runtime, so the extension never asks for it until you enable alerts.

## How it works

The extension refreshes usage through Claude.ai's internal authenticated API.

- Automatic refresh at a configurable interval: 2, 5, 10 or 60 minutes. Session and weekly usage are read on every refresh; routine runs, credits and the prepaid balance change slowly and are re-read every 30 minutes (or on a manual refresh).
- Manual refresh is available from the popup.
- The popup shows the extension version so you can confirm which local build is loaded.
- A badge in the header shows your Claude plan (e.g. Max).
- When your claude.ai session expires, or refreshes keep failing, an inline banner says so, the badge turns gray, and the last known data stays visible, marked as stale, instead of being replaced by zeros.
- Switching claude.ai to another account clears the previous account's data instead of showing it as current.
- On the Free plan, where the usage endpoint returns nothing, the optional page script reads the limits Claude attaches to each reply: the `message_limit` event of the chat completion stream, or the limit frame of the newer `StreamTimeline` stream. It extracts only the limit fields (utilization and reset of the 5-hour and 7-day windows); it never stores or sends anything else, and the reply text is never parsed or kept (compressed frames, which carry the reply, are skipped without being decompressed).

## Features

- Toolbar badge showing the current session percentage: green under 50%, yellow 50 to 80%, red above 80%. When a weekly limit or per-model cap has reached your alert threshold and is fuller than the session, the badge shows that one instead, in red with a W prefix (e.g. `W95`). Hover the icon for both windows and when each resets.
- Usage bar above the claude.ai chat box, with a ✕ to turn it off, following Claude's light or dark theme, with the per-model cap closest to its limit added once it reaches your warning threshold.
- Free plan support through the usage bar.
- Popup with current session and weekly usage cards.
- Per-model weekly sub-limit cards (Fable, Opus, Sonnet and Claude Design), offered on paid plans.
- Usage history with a trend line under the session, weekly and spend bars, hover readout, configurable retention and JSON/CSV export.
- Desktop notifications at 80% and 95%, with configurable thresholds, and one when a session, weekly limit or per-model cap that crossed the warning threshold resets.
- Pace forecast: when your session (or week) is filling fast enough to hit the limit before it resets, the popup, the bar and the toolbar tooltip show roughly when. For the week, Claude's own projection is used when it sends one, and the popup also says when you are on track to last until the reset.
- Pace marker: a tick on the session and weekly bars (and rings) marks where an even pace to the reset would be by now, so a fill past it means the window is going faster than it lasts. Well past it, the card says so. Turn it off under **Pace marker** in the view menu.
- Estimated messages left in the session, from the usage figures of your last replies (with **Read the figures in each reply** on).
- Organization picker in the popup header for accounts with more than one Claude organization.
- **Display options** menu in the popup: a **Metrics** section to show/hide optional cards (per-model weekly limits, daily routine runs, usage by product and extra credits, with Select all / Deselect all), a **Design** section for the four layouts, the trend line and the pace marker, and a **Theme** section with six color palettes; your choices are remembered.
- Daily routine-runs card (`used / limit`), shown only on plans that include routine runs.
- Paid extra-credits card with spend, monthly limit and prepaid balance.
- Subscription badge in the header (Max, Pro, Team, etc.).
- Reset countdowns when Claude returns reset timestamps.
- Manual refresh button.
- Quick link to `https://claude.ai/settings/usage`.
- Local storage caching so the last known value remains visible between refreshes.
- Interface, notifications and store listing in English, Spanish, Brazilian Portuguese, German, French, Italian, Japanese, Korean and Chinese (Simplified and Traditional), following the browser language. The store listing is also available in 12 more languages, where the interface stays in English.

| Four layouts: Classic, Mixed, Grid, List | Six color themes |
|---|---|
| ![The four popup layouts](docs/screenshots/layouts.png) | ![The six color themes](docs/screenshots/themes.png) |

## Browser support

- **Google Chrome**: Manifest V3, uses `manifest.json`.
- **Mozilla Firefox**: Manifest V3, uses `manifest.firefox.json` (packaged as `manifest.json` by the build script).
- **Microsoft Edge**: runs the Chrome package, published on [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/ilidbhklkpefboidlfeoiiacepcefinp).

The codebase uses the standard `chrome.*` extension APIs, which Firefox supports via the WebExtensions namespace.

## Run locally

Load the unpacked extension from the inner `extension/` directory in this repository.

The extension files are here:

- `extension/manifest.json`
- `extension/background.js`
- `extension/popup.html`

### Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `extension/` folder inside this repo.
5. Pin the extension if you want fast access from the toolbar.

### Firefox

Firefox uses a separate manifest (`manifest.firefox.json`). To load it temporarily:

1. In a copy of the `extension/` folder, replace `manifest.json` with the contents of `manifest.firefox.json` (Firefox reads `manifest.json`).
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...**.
4. Select the `manifest.json` inside that copied folder.
5. The add-on stays loaded until you restart Firefox.

For a permanent install, use the published add-on at <https://addons.mozilla.org/firefox/addon/claude-usage-meter/>.

## Notes for local testing

- You must already be logged in to `https://claude.ai`.
- After loading the extension, open the popup and confirm the version shown there matches the current build.
- Automatic refresh should work without manually opening the usage page.
- Usage is read exclusively through Claude.ai's authenticated API in `background.js`. If Claude changes that internal API, refresh may stop working until the extension is updated.

## Project structure

- `extension/manifest.json`: extension manifest and permissions.
- `extension/background.js`: automatic refresh logic, Claude API fetching, storage, usage-history sampling, threshold notifications, and badge updates.
- `extension/popup.html`: popup markup.
- `extension/popup.css`: popup styling.
- `extension/popup.js`: popup rendering, sparklines and their hover readout, manual refresh flow, and storage listeners.
- `extension/options.html` and `extension/options.js`: settings page with notification thresholds, the usage-bar toggles, history retention, export and clear.
- `extension/page/bar.js`: the usage bar on claude.ai (isolated world, closed shadow root, no network requests).
- `extension/_locales/`: translated strings (`messages.json`) for the ten supported languages (the other folders carry only the store name and description).
- `extension/page/stream.js`: the optional page-world reader for the limits attached to each reply (the `message_limit` event of chat completion streams and the limit frame of `StreamTimeline` streams); it extracts only the limit fields and never stores or sends anything else.
- `extension/welcome.html`, `extension/welcome.js` and `extension/welcome.css`: the packaged welcome page opened once at install (sign-in check, the bar and how to turn it off, pinning, alerts).

## Privacy

- All data is stored locally on your device via `chrome.storage.local`, including the usage history: no account, no server, no sync.
- No analytics, no telemetry, no third parties.
- The extension never stores or sends your prompts, Claude's replies, projects or files. Only with **Read the figures in each reply** on (Settings) does it scan each reply, and only for the usage figures attached to it.
- Uninstalling opens an optional one-question survey on claude-monitor.com. The URL carries the extension version and browser family; in Chrome and Edge, from 1.21, also a few coarse values after the `#` (plan type, bar on or off, whether the bar found the chat box, the result of the last refresh, an install-age bucket and, from 1.26, whether a usage reading ever came in). A `#` fragment does not reach the server when the page opens; the page sends those values only if you tick its checkbox when you answer the survey. No identifier, organization or usage figure is ever in the URL.
- The manifest lists five claude.ai API paths, and five read-only `GET` requests to them are all the code makes. Chrome ignores the path in host permissions, though, so it grants access to all of claude.ai and says so at install ("Read and change your data on claude.ai"). What keeps the extension to those five reads is this public code, the signed release checksums and store review, not the browser. See [SECURITY.md](SECURITY.md) for the full permission breakdown and a test you can run yourself.
- Full privacy policy: <https://claude-monitor.com/privacy>

## Further reading

Write-ups and videos by others about Claude's usage limits and this extension:

- [How I Keep Track of My Claude Usage Limits](https://www.gotsheet.xyz/p/how-i-keep-track-of-my-claude-usage-limits), by Eamonn Cottrell: a write-up on using the extension day to day.
- [How to Track Claude Usage Limits in Chrome (Free Extension)](https://www.youtube.com/watch?v=kQiyrSNLwtg), by Eamonn Cottrell: a short video walkthrough of the extension.
- [Claude Usage Limits Explained: The 5-Hour Session, the Weekly Cap, and What Counts](https://chudi.dev/blog/claude-usage-limits), by Chudi Nnorukam: when the limits reset, what counts toward them, and measured numbers from a day of 3,563 Claude Code turns.

## Contributing

Bug reports and feature requests are welcome via [GitHub Issues](https://github.com/claude-monitor/claude-monitor-browser-extension/issues).

Pull requests are welcome. For non-trivial changes, please open an issue first to discuss the scope.

## Security

The full security model, threat model, and vulnerability-reporting process are documented in **[SECURITY.md](SECURITY.md)**.

To report a vulnerability, email <support@claude-monitor.com> instead of opening a public issue.

## License

[MIT](LICENSE) © Digital Advanced Solutions

Claude Monitor (formerly Claude Usage Monitor) is an independent project and is not affiliated with Anthropic.

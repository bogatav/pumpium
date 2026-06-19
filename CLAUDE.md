# CLAUDE.md

Guidance for Claude Code when working in this repo. For user-facing features and install instructions, see [README.md](README.md).

## Project overview

Pumpium is a cross-platform Electron GUI for managing Appium test servers. It spawns local Appium instances via `npx appium`, streams their logs into tabs in the app window, and can detect and kill system-wide Appium processes. A remote-connection tab is stubbed but not fully wired up.

## Commands

From [package.json](package.json):

- `npm start` — launch the app in Electron.
- `npm run dev` — same, with `--enable-logging`.
- `npm run build` — electron-builder, auto-detect platform.
- `npm run build:mac` — universal DMG (Apple Silicon + Intel).
- `npm run build:win` — NSIS installer + portable `.exe`.
- `npm run build:win:portable` — portable `.exe` only.
- `npm run build:linux` — AppImage + `.deb`.
- `npm run lint` — ESLint (flat config) over `src/`, `test/`, and config files.
- `npm test` — `node --test` unit tests for the platform-agnostic core.

Installers land in `dist/`. Tests cover only the pure core (`appiumArgs`, `detector`, `settingsFile`) — **there is no UI/E2E suite**. `lint` and `test` run in CI on push/PR ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## Tech stack

- Electron 42, electron-builder 24.
- Runtime dep: `tree-kill` (graceful child-process termination).
- Renderer is **vanilla JS, no framework, no bundler** — scripts are included via `<script>` tags in [index.html](src/renderer/html/index.html) in a fixed load order.
- Node built-ins used in main: `child_process`, `fs`, `path`.

## Architecture

Three layers:

### Main process — [src/hosts/electron/](src/hosts/electron/)

- [main.js](src/hosts/electron/main.js) — entry (declared as `"main"` in [package.json](package.json)); creates `BrowserWindow`, wires lifecycle, tracks Appium child processes.
- [ipcHandlers.js](src/hosts/electron/ipcHandlers.js) — registers `ipcMain.handle` / `ipcMain.on` for every channel.
- [preload.js](src/hosts/electron/preload.js) — exposes `window.appiumApi` via `contextBridge`.
- [settings.js](src/hosts/electron/settings.js) — load/save user settings file in Electron `userData`.
- [config.js](src/hosts/electron/config.js) — window dimensions, defaults, error strings.

### Core (platform-agnostic) — [src/core/](src/core/)

- [system.js](src/core/system.js) — cross-platform process ops (spawn, kill, list via `ps`/PowerShell).
- [appium/runner.js](src/core/appium/runner.js) — spawn `npx appium`, pipe stdout/stderr out to callers.
- [appium/detector.js](src/core/appium/detector.js) — find / kill running Appium processes system-wide.
- [appiumArgs.js](src/core/appiumArgs.js) — build Appium CLI args from a config object.
- [defaults.js](src/core/defaults.js) — default port `4723`, address `0.0.0.0`.
- [settingsFile.js](src/core/settingsFile.js) — JSON read/write for `pumpium-settings.json`.

### Renderer — [src/renderer/](src/renderer/)

- [html/index.html](src/renderer/html/index.html) — single HTML entry; loads CSS then ~9 JS modules in order.
- JS modules in [src/renderer/js/](src/renderer/js/):
  - `app.js` — bootstrap: registers IPC listeners, global shortcuts, inits tabs.
  - `tabs.js`, `tabs-local.js`, `tabs-remote.js` — tab model + UI for local/remote tab types.
  - `log.js` — log rendering, 4xx/5xx filters, Ctrl+F search.
  - `appium-status.js` — "Appium running?" modal and kill action.
  - `toolbar.js` — language + theme dropdowns, tab-type toggle.
  - `form.js` — sync form inputs (address, port, flags) with tab state.
  - `dom.js` — cached DOM refs.
  - `utils.js` — `t()` i18n helper and misc utilities.
  - `constants.js` — UI constants, i18n keys.
- [i18n/](src/renderer/i18n/) — `i18n.js` + `locales/en.json`, `locales/ru.json`.
- [themes/themes.js](src/renderer/themes/themes.js) — apply theme by CSS class. Themes: **Darcula**, **macOS Dark**, **Quite Light**.
- [css/styles.css](src/renderer/css/styles.css) — all theme styles.
- [config/config.js](src/renderer/config/config.js) — renderer-side constants (port limits, etc).

## IPC channels

Contract between main and renderer — defined in [ipcHandlers.js](src/hosts/electron/ipcHandlers.js) and surfaced in [preload.js](src/hosts/electron/preload.js) as `window.appiumApi`:

| Channel               | Direction           | Purpose                                                    |
|-----------------------|---------------------|------------------------------------------------------------|
| `appium:start`        | invoke → handle     | Start Appium for a tab (`{ config, tabId }`).              |
| `appium:stop`         | invoke → handle     | Stop Appium for a tab (`tabId`).                           |
| `appium:checkRunning` | invoke → handle     | List system-wide Appium processes.                         |
| `appium:killPids`     | invoke → handle     | Kill specified PIDs.                                       |
| `appium:state`        | renderer send → on  | Persist tab/app state before quit.                         |
| `appium:log`          | main send → on      | Stream stdout/stderr line to renderer.                     |
| `appium:stopped`      | main send → on      | Notify renderer a tab's server exited.                     |
| `appium:initialState` | main send → on      | Push saved state on startup.                               |
| `appium:requestState` | main send → on      | Ask renderer to serialize and send current state.          |

Multiple concurrent servers are tracked in main via port → `{process, tabId}` maps, so adding new tab types must preserve that keying.

## Settings persistence

- File: `pumpium-settings.json` in Electron `app.getPath('userData')`.
- Shape: `{ lang, theme, tabs: [{ type, customTitle, config }] }`.
- Gitignored. **This is user data — never commit it, and don't assume it exists on first launch.**

## Conventions

- Vanilla JS; **do not introduce TypeScript, a bundler, or a frontend framework** without discussion.
- Renderer modules communicate through shared state on `window` / module-scope vars, not via imports.
- All user-visible strings should go through `t(key)` in [utils.js](src/renderer/js/utils.js) with matching entries in both [en.json](src/renderer/i18n/locales/en.json) and [ru.json](src/renderer/i18n/locales/ru.json).
- Adding a new IPC channel requires edits in **both** [ipcHandlers.js](src/hosts/electron/ipcHandlers.js) (handler) and [preload.js](src/hosts/electron/preload.js) (bridge method).

## Gotchas

- `dist/` is build output (gitignored). Don't edit, don't read for "source".
- Remote-server tab is stubbed — see README roadmap before extending it.
- The app spawns Appium via `npx appium`, so it relies on the user's Node + Appium being on `PATH`. Error handling for missing Appium is thin.
- macOS code signing and notarization are driven by `APPLE_*` env vars consumed in [electron-builder.config.js](electron-builder.config.js).
- `tree-kill` is used because Appium spawns child drivers; plain `process.kill()` orphans them.

# ORBITAL PURGE — desktop builds

ORBITAL PURGE runs as a **native desktop window** on Windows, macOS and Linux using Electron 45. It needs no Ember session, no internet connection and no local `npm start`: the Electron main process starts a loopback-only static server on a random `127.0.0.1` port and loads the standalone game in a `BrowserWindow`.

## Run from source

```powershell
# from the repo root
npm install --prefix orbital-purge
npm run desktop --prefix orbital-purge
```

- Window: **1440 × 900** default, minimum 1100 × 720, dark background and app icon.
- **F11** toggles fullscreen. The minimal **Game** menu also has `Toggle Fullscreen`, `Reload Mission UI` (Ctrl+Shift+R), and Quit.
- Close the window to quit (macOS keeps the app in the dock; Cmd+Q quits).
- `npm run desktop:dev --prefix orbital-purge` adds a View → Toggle DevTools item for local debugging.

`desktop/launch.mjs` is a tiny launcher that clears `ELECTRON_RUN_AS_NODE` before spawning Electron. Some Node tooling environments export that variable globally; without clearing it Electron would run as Node instead of opening a window.

## Windows x64

Built and included in this workspace:

| File | What it is |
| --- | --- |
| [`dist-desktop/ORBITAL-PURGE-0.1.0-win-x64.zip`](../dist-desktop/ORBITAL-PURGE-0.1.0-win-x64.zip) | **Portable ZIP.** Extract anywhere, then run `ORBITAL PURGE.exe`. This is the simplest option and the unpacked app it contains was verified on Windows. |
| [`dist-desktop/ORBITAL-PURGE-0.1.0-win-x64.exe`](../dist-desktop/ORBITAL-PURGE-0.1.0-win-x64.exe) | Single-file self-extracting portable exe (electron-builder `portable` target). It embeds the same app; no installer is required. |

Rebuild on Windows:

```powershell
npm run dist:win --prefix orbital-purge
```

Outputs go to `orbital-purge/dist-desktop/` (ignored by git). The installer target was intentionally removed because electron-builder's NSIS uninstaller stub cannot be extracted on this build host; use the portable EXE or ZIP. If an organisation's Application Control / WDAC policy blocks unsigned self-extracting wrappers, use the ZIP instead and launch `ORBITAL PURGE.exe` directly.

> **Important on this workstation:** the workspace folder carries a Windows `Low Mandatory Level` label. Electron binaries launched from inside that folder abort immediately with `0x80000003` (the `npm run desktop` dev launcher included). Copy/extract the ZIP to a normal folder such as Desktop or Downloads, then run `ORBITAL PURGE.exe` there. This is a folder-label issue, not a game bug; the extracted app from the build was verified from a normal-integrity temp folder.

The build is **unsigned**. On another Windows PC, SmartScreen may show "Windows protected your PC": choose **More info → Run anyway**. For a public release, sign the executable with an Authenticode certificate.

## macOS (x64 + Apple silicon)

macOS apps must be built on macOS (or a macOS GitHub runner); a DMG is not cross-buildable from Windows. On a Mac:

```bash
cd orbital-purge
npm install
npm run dist:mac
```

Expected outputs in `dist-desktop/`: `ORBITAL-PURGE-0.1.0-mac-x64.dmg`, `ORBITAL-PURGE-0.1.0-mac-arm64.dmg`, and matching `.zip` archives. The app bundles both Intel and Apple silicon Electron binaries.

These builds are unsigned and not notarised (the config sets `identity: null`). For local testing after downloading, right-click the app → **Open**, or run:

```bash
xattr -dr com.apple.quarantine "/Applications/ORBITAL PURGE.app"
```

For a public macOS release add an Apple Developer ID certificate, hardened runtime/entitlements and notarisation. Personal/local use works with the Open-Anyway step.

## Linux (x64)

Build on Linux (or the provided Ubuntu runner):

```bash
cd orbital-purge
npm install
npm run dist:linux
```

Outputs: `ORBITAL-PURGE-0.1.0-linux-x64.AppImage` and `.tar.gz`. Run:

```bash
chmod +x ORBITAL-PURGE-0.1.0-linux-x64.AppImage
./ORBITAL-PURGE-0.1.0-linux-x64.AppImage
```

On minimal distributions AppImage may need FUSE (`libfuse2` / `libfuse2t64`) — or use the tar.gz and run `orbital-purge` inside it.

## One CI job builds all three

The repo workflow [`.github/workflows/desktop-builds.yml`](../.github/workflows/desktop-builds.yml) has a Windows, macOS and Ubuntu matrix:

- trigger it manually with **Actions → Orbital Purge Desktop Builds → Run workflow**;
- or push a tag matching `orbital-purge-v*`;
- each runner installs Node 22, runs `npm ci` and `npm test`, builds with `dist:win` / `dist:mac` / `dist:linux`, and uploads the target artifacts for 30 days.

That is the recommended path for getting all three operating-system builds from this Windows workspace. The macOS and Linux files have **not** been built or executed on this Windows host; the CI workflow runs the respective native builders.

## Shell details

- Main process: [`main.cjs`](main.cjs). It binds a random port on `127.0.0.1`, serves only files inside the app root with path traversal checks, denies window popups/off-site navigation, and closes the server on quit.
- Electron window: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; the game is ordinary renderer-only Canvas/Web Audio code. It never accesses Node APIs.
- Runtime assets come from the same `assets/pixellab/` folder as the browser build. The `src/**` files, generated asset modules, favicon and HTML/CSS are packaged inside `app.asar`; no tests/tools/node_modules are shipped in the app.
- App identity: `com.vanguardorbital.orbitalpurge`; product name `ORBITAL PURGE`; icon derived from the PixelLab Vanguard emblem.
- No saved progression exists yet, so there is no game save to migrate or back up. Electron keeps only its own window/profile cache under the OS app-data folder.

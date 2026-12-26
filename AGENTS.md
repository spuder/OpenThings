# AGENTS.md

Guidance for AI coding agents (and humans) working on OpenThings.

## What this is

A self-hosted, local-first task manager. It is **inspired by the principles** of two apps:

- **Things 3** by Cultured Code: calm design, Areas → Projects → Headings → To-dos, When vs Deadline, Today / This Evening / Upcoming / Anytime / Someday / Logbook, fast keyboard capture.
- **Super Productivity** (SP): time tracking, Pomodoro, Eisenhower matrix, habits, completion sounds, short-syntax quick add.

Plus features neither has, such as the 48-hour **Brain Dump**.

## Licensing and clean-room rules (read before writing code)

The two inspirations have different licenses, so they are treated differently.

### Things 3: closed source, clean room only

Things is proprietary software. Everything inspired by it must be an **independent, clean-room implementation**:

- Work only from publicly observable behavior (using the app, public descriptions of features). Never decompile, disassemble, or inspect the app bundle, its databases' internals beyond documented export, network traffic, or private resources.
- Copy **no** code, icons, logos, artwork, sounds, screenshots, fonts, color palettes taken from the app, or UI copy/strings.
- Don't reproduce its trade dress: layouts, icons and visual details here are our own. Similar *concepts* (a "Today" list, a checkbox) are fine; pixel-matching their look is not.
- Don't use the Things name or Cultured Code marks for branding, app icons, or marketing. Factual comparison ("inspired by Things") in docs is fine.
- The Things 3 importer (planned) must read data the user exports or owns; it must not depend on undocumented internals beyond what's needed to read the user's own data, and must not bundle any Cultured Code code.

### Super Productivity: MIT licensed, reuse allowed

SP is open source under the MIT License (https://github.com/super-productivity/super-productivity), so its **code may be reused or adapted**, with these conditions:

- Keep SP's copyright and MIT permission notice: add an entry to `THIRD_PARTY_NOTICES.md` naming the source file(s), the upstream commit, and what was adapted.
- Put a header comment in any adapted file: `Adapted from Super Productivity (MIT), <path> @ <commit>`.
- Don't use SP's name or logo as our branding.

### Our own assets

- Icons in `src/lib/ui/Icon.svelte` are original drawings for this project.
- Sounds in `src/lib/sound.ts` are synthesized at runtime; no audio files are shipped.
- Fonts: Inter and Caveat via `@fontsource` (SIL Open Font License).

When in doubt, write it from scratch and say so in the PR description.

## Stack

- Svelte 5 (runes) + TypeScript + Vite
- SQLite in the browser via `sql.js` (WASM), persisted to IndexedDB
- `chrono-node` for natural-language date fallback in quick add
- Vitest for unit tests, Playwright (dev only) for screenshots

- Capacitor 8 for the iOS app (`ios/`, Swift Package Manager, no CocoaPods); see `docs/ios.md`
- Server: Bun + `bun:sqlite` (`server/`), one process in the Docker image serving the app, sync, REST API and MCP; see `docs/sync.md` and `docs/api.md`. Tested with `bun test`.

Desktop: Tauri v2 shell in `src-tauri/` (Rust), see `docs/desktop.md`.
Capacitor 8 for the Android app too (`android/`, Java, no Kotlin); see `docs/android.md`.

## Commands

```sh
npm install
npm run dev        # http://localhost:5173 (proxies /api and /mcp to npm run server)
npm run server     # Bun server on :8080: app (dist/), sync, REST, MCP
npm test           # vitest
npm run test:server  # bun test server
npm run check      # svelte-check + tsc
npm run build
npm run tauri dev  # desktop app (needs Rust; see docs/desktop.md)
npx cap sync ios   # copy the build into the iOS project (open it in Xcode on a Mac)
npx cap sync android  # same for the Android project (open it in Android Studio, or ./gradlew assembleDebug)
```

## Releasing

Releases are automatic once a version bump merges to `main`; never push a `v*` tag by hand. Steps, details and how to check the result: `.claude/skills/release/SKILL.md` and `docs/desktop.md#releasing`.

1. `scripts/bump-version.sh X.Y.Z`, add a `CHANGELOG.md` entry, open a `Release vX.Y.Z` PR.
2. Merge it after checks pass. The *Tag release* workflow tags it, then Desktop notarizes, publishes the GitHub release, bumps the Homebrew cask (spuder/homebrew-openthings) and publishes the Arch packages (pacman repo on the release; AUR when `AUR_SSH_KEY` is set); Container publishes the image; Firefox submits the extension to its addons.mozilla.org listing (when `AMO_API_KEY` / `AMO_API_SECRET` are set), where Mozilla reviews it.

Version numbers live in several files, including the Arch PKGBUILDs and the Firefox extension manifest; only change them with `scripts/bump-version.sh`, never by hand.

## Code map

| Path | Purpose |
| --- | --- |
| `src/lib/schema.ts` | Schema, added columns, op format, UUIDv7, HLC, tag merging: shared by the app and the server |
| `src/lib/db.ts` | App database (sql.js): `insert` / `update` / `remove`, op log, applying remote ops, IndexedDB persistence |
| `src/lib/store.svelte.ts` | App state (runes) and every write action |
| `src/lib/views.ts` | Pure view filters (Inbox, Today, Upcoming, Matrix, Brain Dump expiry, streaks) |
| `src/lib/parse.ts` | Quick-add syntax parser and recurrence helpers |
| `src/lib/commands.ts` | Command registry and keyboard handling |
| `src/lib/sound.ts` | Synthesized UI sounds |
| `src/lib/sync/` | Sync protocol types, sync engine (status, push/pull), native bridge — see `docs/sync.md` |
| `server/` | Bun server: `db.ts` (op store + materialized state), `service.ts` (to-do actions mirroring the store), `app.ts` (HTTP routes, REST), `mcp.ts` (MCP tools), `index.ts` (entry) — see `docs/api.md` |
| `src/lib/import/` | Importers for other task managers; Things 3 database reader and mapping — see `docs/import.md` |
| `src/lib/theme.svelte.ts`, `src/lib/omarchy-themes.ts`, `src/lib/omarchy.ts` | Appearance; on an Omarchy desktop the app follows its theme (`omarchy.ts` parses `colors.toml`, sent by `src-tauri/src/omarchy.rs`). Omarchy palettes are generated by `scripts/import-omarchy-themes.mjs` (MIT, see THIRD_PARTY_NOTICES) — don't hand-edit |
| `src/lib/features.svelte.ts` | Optional features toggled in Settings (Brain Dump, This Week); `viewEnabled()` gates sidebar, Quick Find, nav commands and `store.go` |
| `src/lib/backdrops/`, `src/lib/background.svelte.ts` | Animated backgrounds: 2D canvas (`canvas.ts`) and WebGL2 (`shaders.ts`) backdrops, and `pacer.ts`, which adapts the frame rate. Motion depends on elapsed time, never on frame count. `ui/AnimatedBackground.svelte` runs the chosen one |
| `src/lib/env.ts` | Touch / narrow-screen detection |
| `src/lib/reminders.svelte.ts` | Due/upcoming reminder logic and notification delivery (service worker `public/sw.js`) |
| `src/lib/native/` (Capacitor: iOS, Android) | Native shell integration. `shell.ts` detects Capacitor; `capacitor.svelte.ts` (lazy-loaded, native only) schedules local notifications, writes the widget snapshot, imports to-dos from extensions; `snapshot.ts` is the pure, tested part |
| `capacitor.config.ts` | Capacitor config; fixed `capacitor://localhost` origin so IndexedDB persists |
| `ios/App/App/` | iOS app target: `OpenThingsPlugin.swift` (JS `OpenThingsNative`, App Group I/O), `OpenThingsViewController.swift`, `OpenThingsIntents.swift` (Shortcuts) |
| `ios/App/Shared/` | Swift shared by app and extensions: App Group paths, snapshot and pending-item formats |
| `ios/App/OpenThingsWidgets/`, `ios/App/OpenThingsShare/` | Widget and Share Sheet extensions |
| `ios/App/Config/OpenThings.xcconfig` | Bundle id, App Group, URL scheme, team: the one place to change them |
| `android/app/src/main/java/io/github/spuder/openthings/` | Android app: `OpenThingsPlugin.java` (same JS `OpenThingsNative` plugin as iOS), `SharedQueue.java` (queued to-dos and widget snapshot, the App Group's counterpart), `ShareActivity.java`, `TodayWidget.java` / `SyncWidget.java` / `Widgets.java` |
| `extensions/firefox/`, `.github/workflows/firefox.yml` | Firefox quick-add extension (also Zen); listed on addons.mozilla.org, submitted on each release; see `extensions/firefox/README.md` |
| `.github/workflows/android.yml`, `scripts/android-keystore.sh` | Signed APKs for testers, the `android-preview` pre-release, APKs on releases; see `docs/android.md#signing` |
| `src/lib/ui/*` | Svelte components |
| `src/lib/native/` (Tauri: desktop) | The same folder also holds the desktop bridge: `desktop.ts` (guarded by `isDesktop`), main-window wiring, quick-add window, Settings → Desktop — see `docs/desktop.md` |
| `src-tauri/` | Tauri desktop shell (Rust): windows, tray, menu bar, global hotkey, deep links / CLI, native notifications. `npm run tauri dev` |
| `packaging/arch/` | AUR PKGBUILDs (`openthings` from source, `openthings-bin`), checked by `.github/workflows/desktop.yml` |
| `site/` | Product website for GitHub Pages (plain HTML/CSS); the app demo is built into `/app/` by `.github/workflows/pages.yml` |

## Conventions

- **All writes go through `db.insert` / `db.update` / `db.remove`** (via the store). They record the op log that future sync depends on. Never write SQL that mutates data elsewhere. Bulk importers use `db.bulkInsert` (same op log, one transaction).
- **Every user action is a command** in `commands.ts` with a default key. Buttons call commands or store actions; the palette and help sheet read the registry. Keyboard-first is a requirement, not a nice-to-have.
- Logic that can be pure (filters, parsing, dates) lives outside components and has tests in `*.test.ts`.
- IDs are UUIDv7; ordering uses fractional `sort` values; dates are local `YYYY-MM-DD` strings.
- Deleting a task sets `deleted_at` (Trash); it's purged 30 days later. Only Brain Dump expiry and Trash purge hard-delete rows.
- Schema changes are additive, in `ADDED_COLUMNS` in `schema.ts`, so existing browser and server databases upgrade in place.
- The server reuses the app's pure modules (`parse.ts`, `views.ts`, `dates.ts`, `schema.ts`); keep them free of browser-only imports. REST and MCP writes go through `ServerDb.insert` / `update` / `remove` (same op log), and a new REST route or MCP tool calls `Service` rather than SQL.
- The UI must work at phone width (≤ 760px) and with touch: no hover-only controls, 44px touch targets, no reliance on double click.
- Brain Dump items are tasks with `dump = 1`. Unchecked ones are deleted for good 48 hours after `created_at`. Moving one to any list clears `dump`.
- Native shells only add capabilities: guard Tauri code with `isDesktop` and Capacitor code with `isNativeShell()` so web, PWA and Docker builds are unaffected, and keep data writes in the main window's store.
- **Native code stays in `ios/`, `android/` and `src/lib/native/`.** Web code that touches it is guarded by `isNativeShell()` and loads the Capacitor module lazily, so web, PWA and Docker builds are unaffected. Native shells use the `window.OpenThings` bridge; they don't reimplement sync or reminders. Extensions, Share and widgets never write the database: they queue items (iOS: the App Group; Android: `SharedQueue`) and the app imports them through the store (op log).
- Optional features are listed in `FEATURES` in `features.svelte.ts`. A new optional view must be gated through `viewEnabled()`.
- Keep the UI calm: few elements per row, short animations (`transform`/`opacity`), no new colors without a token in `app.css`.

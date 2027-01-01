# Changelog

Release notes for OpenThings. Each release is also published on [GitHub Releases](https://github.com/spuder/OpenThings/releases).

## [v0.23.0](https://github.com/spuder/OpenThings/releases/tag/v0.23.0) - 2027-01-01

### What's Changed

* Drag Brain Dump items to reorder them, or into, between and out of sections, including empty ones. On a touch screen, press and hold, then move; Escape cancels and ⌘/Ctrl Z undoes a drop. ⌥↑ / ⌥↓ now reorders there too. The Brain Dump keeps the order you give it, and new items go last. By @spuder in https://github.com/spuder/OpenThings/pull/178

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.22.0...v0.23.0

## [v0.22.0](https://github.com/spuder/OpenThings/releases/tag/v0.22.0) - 2026-12-25

### What's Changed

* Nine new animated backgrounds in Settings → Appearance: Silk, Contours, Caustics, Pond, Fireflies, Constellations, Starlings, Wind and Meadow. They react when you complete a to-do, and in Constellations each one you complete joins the day's stars. By @spuder in https://github.com/spuder/OpenThings/pull/174
* Smoother backgrounds: they now run at your display's refresh rate instead of a fixed 30 fps, slowing down when the device can't keep up and, where the browser reports it, on battery. By @spuder in https://github.com/spuder/OpenThings/pull/174

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.21.0...v0.22.0

## [v0.21.0](https://github.com/spuder/OpenThings/releases/tag/v0.21.0) - 2026-12-25

### What's Changed

* Double-clicking a word in an open to-do selects it, in the title, notes and checklist, instead of closing the to-do. Double click now only opens a to-do; press Escape or click outside to close it. By @spuder in https://github.com/spuder/OpenThings/pull/170

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.20.0...v0.21.0

## [v0.20.0](https://github.com/spuder/OpenThings/releases/tag/v0.20.0) - 2026-12-06

### What's Changed

* Deleting a project takes one step: choose Delete project in the project menu and it moves to the Trash with its to-dos, with an Undo button in the toast. The Trash now lists deleted projects for 30 days; Restore brings back the project, its headings and the to-dos deleted with it (⇧U in the Trash), and Delete removes it for good. By @spuder in https://github.com/spuder/OpenThings/pull/168 (https://github.com/spuder/OpenThings/issues/157)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.19.0...v0.20.0

## [v0.19.0](https://github.com/spuder/OpenThings/releases/tag/v0.19.0) - 2026-12-05

### What's Changed

* Projects have notes: a field under the project's title, above its first to-do, that grows as you type and saves when you click away. Press ⇧N in a project, or choose Add notes / Edit notes in the project menu (⇧L), to jump into it. By @spuder in https://github.com/spuder/OpenThings/pull/166

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.18.0...v0.19.0

## [v0.18.0](https://github.com/spuder/OpenThings/releases/tag/v0.18.0) - 2026-11-26

### What's Changed

* Completing a project is celebrated: confetti, a spinning gold coin stamped with the OpenThings logo, the project's name and a short fanfare that ends in a "woo-hoo". Tap, click or press any key to skip it. Turn it off in Settings → Features → Celebrate finished projects; with reduced motion on, the coin just fades in and there is no confetti. By @spuder in https://github.com/spuder/OpenThings/pull/163 (fixes https://github.com/spuder/OpenThings/issues/156)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.17.3...v0.18.0

## [v0.17.3](https://github.com/spuder/OpenThings/releases/tag/v0.17.3) - 2026-11-26

### What's Changed

* Every picker now shows colored icons, like the sidebar: When, Deadline, Move (including areas and project progress), Reminder and Tag. The When and Deadline chips in an open to-do get an × to clear them, and chip × buttons are always visible instead of only on hover. By @spuder in https://github.com/spuder/OpenThings/pull/161

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.17.2...v0.17.3

## [v0.17.2](https://github.com/spuder/OpenThings/releases/tag/v0.17.2) - 2026-11-24

### What's Changed

* macOS: typing into a to-do no longer turns into keyboard shortcuts after ⌘ was used (⌘Tab, Spotlight, screenshots, the quick-add hotkey). A ⌘ key-up that macOS never delivered used to leave ⌘ counted as held. By @spuder in https://github.com/spuder/OpenThings/pull/158

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.17.1...v0.17.2

## [v0.17.1](https://github.com/spuder/OpenThings/releases/tag/v0.17.1) - 2026-11-17

### What's Changed

* Lower idle CPU: sounds no longer keep the audio output open between plays. The audio context is suspended once a sound has finished ringing and resumed for the next one. By @spuder in https://github.com/spuder/OpenThings/pull/152 (fixes https://github.com/spuder/OpenThings/issues/150)
* The animated background pauses while the window is unfocused or hidden, including on another workspace on Linux, and picks up where it left off when you come back. By @spuder in https://github.com/spuder/OpenThings/pull/153 (fixes https://github.com/spuder/OpenThings/issues/151)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.17.0...v0.17.1

## [v0.17.0](https://github.com/spuder/OpenThings/releases/tag/v0.17.0) - 2026-11-15

### What's Changed

* Animated backgrounds: pick Aurora, Particles or Waves in Settings → Appearance (None turns it off). Waves is the default. They follow your theme, stay still with reduced motion, and pause when the tab is hidden. By @spuder in https://github.com/spuder/OpenThings/pull/147 and https://github.com/spuder/OpenThings/pull/148

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.16.0...v0.17.0

## [v0.16.0](https://github.com/spuder/OpenThings/releases/tag/v0.16.0) - 2026-11-14

### What's Changed

* Projects keep completed to-dos: a checked-off to-do stays in place, crossed out, until midnight, then moves to a Completed section at the bottom that you can show or hide (Z C). Completed to-dos are struck through in every list. By @spuder in https://github.com/spuder/OpenThings/pull/145

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.15.1...v0.16.0

## [v0.15.1](https://github.com/spuder/OpenThings/releases/tag/v0.15.1) - 2026-11-14

### What's Changed

* Sounds keep playing on the macOS app after the Mac sleeps or the audio output changes; before, completion chimes could go silent until the app was relaunched. By @spuder in https://github.com/spuder/OpenThings/pull/143

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.15.0...v0.15.1

## [v0.15.0](https://github.com/spuder/OpenThings/releases/tag/v0.15.0) - 2026-11-12

### What's Changed

* Complete a project, or open it again, from MCP (`complete_project`, `undo: true` to reopen) and the REST API (`POST /api/v1/projects/:id/complete` and `/uncomplete`). Like Complete project in the app, its to-dos are left as they are. By @spuder in https://github.com/spuder/OpenThings/pull/141

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.14.1...v0.15.0

## [v0.14.1](https://github.com/spuder/OpenThings/releases/tag/v0.14.1) - 2026-11-12

### What's Changed

* Quick add from inside a project (⌘N) puts the to-do in that project even when another project has the same name, such as an older completed one. Open projects also win over completed ones of the same name in quick add, the REST API and MCP. By @spuder in https://github.com/spuder/OpenThings/pull/139

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.14.0...v0.14.1

## [v0.14.0](https://github.com/spuder/OpenThings/releases/tag/v0.14.0) - 2026-11-06

### What's Changed

* Idle projects: a project can be active, idle or completed. Idle projects wait in Someday and in a folded Idle section of the sidebar, and their undated to-dos leave Anytime and the Matrix. Make one idle from its menu, with ⇧I, or by dragging it onto Idle or Someday. Scheduling one of its to-dos makes it active again, and a project with nothing scheduled for 14 days drifts to idle (Settings → Features). Also in the REST API and MCP (`set_project_status`), and Someday projects from Things import as idle. By @spuder in https://github.com/spuder/OpenThings/pull/137
* Drag Brain Dump items onto lists in the sidebar to move them out of the Brain Dump. By @spuder in https://github.com/spuder/OpenThings/pull/135 (https://github.com/spuder/OpenThings/issues/132)
* Docs updated for the v0.13.0 sidebar and quick add changes, with accuracy fixes. By @spuder in https://github.com/spuder/OpenThings/pull/133

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.13.0...v0.14.0

## [v0.13.0](https://github.com/spuder/OpenThings/releases/tag/v0.13.0) - 2026-10-30

### What's Changed

* Drag projects into, between, and out of areas in the sidebar, and reorder them. By @spuder in https://github.com/spuder/OpenThings/pull/127 (https://github.com/spuder/OpenThings/issues/126)
* Areas in the sidebar can be collapsed and expanded, with an animation. By @spuder in https://github.com/spuder/OpenThings/pull/125
* The quick add window has rounded corners on macOS, a colored syntax hint, and key hints. By @spuder in https://github.com/spuder/OpenThings/pull/124
* Tighter vertical spacing in the sidebar. By @spuder in https://github.com/spuder/OpenThings/pull/123 (https://github.com/spuder/OpenThings/issues/122)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.12.0...v0.13.0

## [v0.12.0](https://github.com/spuder/OpenThings/releases/tag/v0.12.0) - 2026-10-29

### What's Changed

* On Omarchy, the desktop app's tray icon follows the current theme and updates when the theme changes. By @spuder in https://github.com/spuder/OpenThings/pull/120 (https://github.com/spuder/OpenThings/issues/118)
* Releases publish Arch Linux packages: a pacman repo now, and the AUR once a key is set up. By @spuder in https://github.com/spuder/OpenThings/pull/109

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.11.0...v0.12.0

## [v0.11.0](https://github.com/spuder/OpenThings/releases/tag/v0.11.0) - 2026-10-28

### What's Changed

* The desktop app follows the Omarchy desktop theme. By @spuder in https://github.com/spuder/OpenThings/pull/108 (https://github.com/spuder/OpenThings/issues/107)
* Complete a to-do with C instead of X. By @spuder in https://github.com/spuder/OpenThings/pull/112
* Overlays no longer flicker or bounce when they open, and Ctrl+K toggles the command palette. By @spuder in https://github.com/spuder/OpenThings/pull/111 (https://github.com/spuder/OpenThings/issues/110)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.10.0...v0.11.0

## [v0.10.0](https://github.com/spuder/OpenThings/releases/tag/v0.10.0) - 2026-10-27

### What's Changed

* Importing from Things no longer gives to-dos a deadline in 2009: Things' far-future "no date" value is now read as no date. By @spuder in https://github.com/spuder/OpenThings/pull/104 (https://github.com/spuder/OpenThings/issues/100)
* Nix packages are gone: the flake, NixOS module, FlakeHub publishing and the Nix CI workflow are removed. Install with Homebrew, the release downloads or the container image instead. By @spuder in https://github.com/spuder/OpenThings/pull/105 (https://github.com/spuder/OpenThings/issues/102)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.9.0...v0.10.0

## [v0.9.0](https://github.com/spuder/OpenThings/releases/tag/v0.9.0) - 2026-10-25

### What's Changed

* Quick add keeps one project per to-do, and typing `+` opens a list of projects and areas to pick from with ↑/↓ and ↵. By @spuder in https://github.com/spuder/OpenThings/pull/92 (https://github.com/spuder/OpenThings/issues/79)
* Area and project menus have icons and letter shortcuts, such as R for Rename and H for New heading, while the filter box is empty. By @spuder in https://github.com/spuder/OpenThings/pull/95 (https://github.com/spuder/OpenThings/issues/93)
* The MCP server has an `add_area` tool, so assistants can create an area and file projects and to-dos in it. A name that already exists returns that area instead of a duplicate. By @spuder in https://github.com/spuder/OpenThings/pull/97 (https://github.com/spuder/OpenThings/issues/96)
* The global quick-add shortcut is ⌃Space on macOS, and on Omarchy and Hyprland, Settings → Desktop can write the binding for you. Quick add no longer jumps when it opens on macOS. By @spuder in https://github.com/spuder/OpenThings/pull/101 (https://github.com/spuder/OpenThings/issues/98)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.8.0...v0.9.0

## [v0.8.0](https://github.com/spuder/OpenThings/releases/tag/v0.8.0) - 2026-10-25

### What's Changed

* Multi-selection reads as one selection: the blue bar runs along every selected to-do, and neighbouring selected rows join into one block. By @spuder in https://github.com/spuder/OpenThings/pull/89 (https://github.com/spuder/OpenThings/issues/88)
* Giving a Brain Dump to-do a date, Someday or the Inbox (T, E, R, S or When…) moves it out of the Brain Dump, so it shows in Today and no longer expires after 48 hours. By @spuder in https://github.com/spuder/OpenThings/pull/90 (https://github.com/spuder/OpenThings/issues/87)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.7.0...v0.8.0

## [v0.7.0](https://github.com/spuder/OpenThings/releases/tag/v0.7.0) - 2026-10-25

### What's Changed

* Swipe gestures on phones and tablets: swipe a to-do right for Complete or Move to…, or left for Move to Trash, from a small sheet that keeps the to-do outlined. Move to Trash shows Undo in the toast. By @Copilot and @spuder in https://github.com/spuder/OpenThings/pull/76 (https://github.com/spuder/OpenThings/issues/75)
* Delete project, Delete area and Empty Trash now work in the macOS app: they confirm in the command palette instead of a browser dialog the app couldn't show. By @spuder in https://github.com/spuder/OpenThings/pull/83 (https://github.com/spuder/OpenThings/issues/78)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.6.0...v0.7.0

## [v0.6.0](https://github.com/spuder/OpenThings/releases/tag/v0.6.0) - 2026-10-24

### What's Changed

* The desktop and web apps show the app version in small text at the bottom right. By @spuder in https://github.com/spuder/OpenThings/pull/82 (https://github.com/spuder/OpenThings/issues/81)
* Settings has an About section with the version and platform, such as "OpenThings v0.6.0 · iOS app", on every platform. By @spuder in https://github.com/spuder/OpenThings/pull/84

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.5.0...v0.6.0

## [v0.5.0](https://github.com/spuder/OpenThings/releases/tag/v0.5.0) - 2026-10-24

### What's Changed

* Android app: the Capacitor shell with reminders, links, QR pairing for sync, share to OpenThings, Today and Sync status widgets, the back button, dark mode and app shortcuts. Releases include signed APKs. Not yet tested on a real phone. By @spuder in https://github.com/spuder/OpenThings/pull/53 (https://github.com/spuder/OpenThings/issues/6)
* Brain Dump sections can be removed with the × next to their heading or ⇧⌫, and ⌘Z brings one back. A section also falls off on its own 48 hours after its last to-do was added. Project headings can be removed the same way, or from the list menu (⇧L). By @Copilot and @spuder in https://github.com/spuder/OpenThings/pull/68 (https://github.com/spuder/OpenThings/issues/67)
* Shortcuts: quick add is `N` (`Q` is gone), New project is ⌘⇧N, and ⇧H adds a heading in a project, a section in the Brain Dump or a habit in Habits. ⇧N is no longer used. By @spuder in https://github.com/spuder/OpenThings/pull/68
* The macOS app icon no longer shows dark bars along its edges in the ⌘Tab switcher. By @spuder in https://github.com/spuder/OpenThings/pull/70 (https://github.com/spuder/OpenThings/issues/69)
* A root-level `logo.PNG` for repository previews. By @Copilot in https://github.com/spuder/OpenThings/pull/73 (https://github.com/spuder/OpenThings/issues/71)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.4.2...v0.5.0

## [v0.4.2](https://github.com/spuder/OpenThings/releases/tag/v0.4.2) - 2026-10-23

### What's Changed

* Version bump only; no user-facing changes.

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.4.1...v0.4.2

## [v0.4.1](https://github.com/spuder/OpenThings/releases/tag/v0.4.1) - 2026-10-22

### What's Changed

* Moving a to-do to the Trash or emptying the Trash plays a short paper crumple, synthesized like the completion chime and muted with ⇧M. By @spuder in https://github.com/spuder/OpenThings/pull/62 (https://github.com/spuder/OpenThings/issues/61)
* On a phone, the open to-do's buttons wrap onto a second row, so Done is no longer cut off. By @Copilot in https://github.com/spuder/OpenThings/pull/64 (https://github.com/spuder/OpenThings/issues/63)
* Nix CI caches its builds in the GitHub Actions cache, so the Nix jobs finish sooner. By @spuder in https://github.com/spuder/OpenThings/pull/59

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.4.0...v0.4.1

## [v0.4.0](https://github.com/spuder/OpenThings/releases/tag/v0.4.0) - 2026-10-22

### What's Changed

* Repeating to-dos: a repeat editor (⇧W, the repeat button on an open to-do, or right-click) for daily, weekly on chosen days, monthly on days of the month or a weekday such as the 2nd Tuesday, and yearly, every N periods, ending never, after N times or on a date, with a preview of the next dates. Quick add takes the new forms too, such as `*mon,thu` and `*1st,15th`. By @spuder in https://github.com/spuder/OpenThings/pull/52 (https://github.com/spuder/OpenThings/issues/37)
* Nix flake: `nix run github:spuder/OpenThings` installs the desktop app or the server on Linux and macOS (x86_64 and aarch64), with a NixOS module. Each release tag is also published to FlakeHub. By @spuder in https://github.com/spuder/OpenThings/pull/27 (https://github.com/spuder/OpenThings/issues/12)
* Move to Trash takes the to-do off the list right away again; since multi-select it stayed until the list reloaded. By @spuder in https://github.com/spuder/OpenThings/pull/57 (https://github.com/spuder/OpenThings/issues/56)
* How to use Siri and Shortcuts on iPhone is documented in [docs/ios.md](docs/ios.md#siri-and-shortcuts). By @spuder in https://github.com/spuder/OpenThings/pull/51 (https://github.com/spuder/OpenThings/issues/42)
* Desktop builds finish sooner: the Arch Linux CI work runs as three parallel jobs. By @spuder in https://github.com/spuder/OpenThings/pull/50

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.3.0...v0.4.0

## [v0.3.0](https://github.com/spuder/OpenThings/releases/tag/v0.3.0) - 2026-10-20

### What's Changed

* Select several to-dos at once: Shift+click, ⌘/Ctrl+click and Shift+arrows on desktop, press and hold on a phone. Drag the selection to a new position or onto a list, or complete, schedule, move or delete them together, each as one undo step. Clicking empty space clears the selection. Move now offers every top-level list, leaving out lists whose feature is turned off. By @spuder in https://github.com/spuder/OpenThings/pull/46 (https://github.com/spuder/OpenThings/issues/36)
* `openthings://` links for Automator, Shortcuts and scripts: `openthings://add` takes a title, notes, when, deadline, tags and list, and `save=1` adds without opening quick add. List links such as `openthings://today` work in both the desktop and iOS apps. See [docs/url-scheme.md](docs/url-scheme.md). By @spuder in https://github.com/spuder/OpenThings/pull/47 (https://github.com/spuder/OpenThings/issues/35)
* Pair a phone by scanning a QR code: Settings → Sync on desktop and web shows one once this device has synced with a reachable server, and the iOS app scans it. The server's new `OPENTHINGS_PUBLIC_URL` setting gives the address devices use. By @spuder in https://github.com/spuder/OpenThings/pull/44 (https://github.com/spuder/OpenThings/issues/43)
* The README's self-hosting section shows the `compose.yaml` sample, with `TZ`. By @spuder in https://github.com/spuder/OpenThings/pull/45

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.2.2...v0.3.0

## [v0.2.2](https://github.com/spuder/OpenThings/releases/tag/v0.2.2) - 2026-10-19

### What's Changed

* Releases are automatic: merging a version bump to `main` tags it and publishes the desktop builds, the Homebrew cask and the container image. Only commits on `main` can be released. `scripts/bump-version.sh` sets the version everywhere. By @spuder in https://github.com/spuder/OpenThings/pull/39

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.2.1...v0.2.2

## [v0.2.1](https://github.com/spuder/OpenThings/releases/tag/v0.2.1) - 2026-10-19

### What's Changed

* The desktop app uses the new logo. The macOS icon is padded to Apple's icon grid so it matches other apps in the Dock. By @spuder in https://github.com/spuder/OpenThings/pull/32
* The Homebrew cask no longer warns that OpenThings isn't notarized. Releases have been notarized since v0.2.0. (https://github.com/spuder/OpenThings/issues/31)

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.2.0...v0.2.1

## [v0.2.0](https://github.com/spuder/OpenThings/releases/tag/v0.2.0) - 2026-10-19

### What's Changed

* macOS releases can be signed and notarized when the required Apple credentials are configured. The release workflow now checks notarization. By @spuder in https://github.com/spuder/OpenThings/pull/25
* Updated Arch Linux package checksums and installation guidance. By @spuder in https://github.com/spuder/OpenThings/pull/26
* Fixed Homebrew instructions so users trust the tap before installing. By @Copilot in https://github.com/spuder/OpenThings/pull/29

**Full Changelog**: https://github.com/spuder/OpenThings/compare/v0.1.0...v0.2.0

## [v0.1.0](https://github.com/spuder/OpenThings/releases/tag/v0.1.0)

### What's Changed

* Site: remove em dashes from the webpage copy by @spuder in https://github.com/spuder/OpenThings/pull/9
* Settings → Features: toggle Brain Dump and a new This Week view by @spuder in https://github.com/spuder/OpenThings/pull/10
* iOS app: Capacitor shell, local notifications, widgets, share sheet, Shortcuts by @spuder in https://github.com/spuder/OpenThings/pull/4
* Import Things 3 databases by @spuder in https://github.com/spuder/OpenThings/pull/14
* Remove demo data and the reset button by @spuder in https://github.com/spuder/OpenThings/pull/15
* Show feature icons in Settings and recolor This Week by @spuder in https://github.com/spuder/OpenThings/pull/18
* Show a toast when shortcuts move or flag a to-do by @spuder in https://github.com/spuder/OpenThings/pull/16
* Progressive tag autocomplete in quick add by @spuder in https://github.com/spuder/OpenThings/pull/17
* Tap to accept the tag suggestion in quick add by @spuder in https://github.com/spuder/OpenThings/pull/19
* Desktop app (Tauri): macOS and Arch Linux / Hyprland by @spuder in https://github.com/spuder/OpenThings/pull/5
* Add a white and black outline to the logo by @spuder in https://github.com/spuder/OpenThings/pull/22
* Sync server, REST API and MCP endpoint by @spuder in https://github.com/spuder/OpenThings/pull/20
* Publish macOS builds through a Homebrew tap by @spuder in https://github.com/spuder/OpenThings/pull/23

**Full Changelog**: https://github.com/spuder/OpenThings/commits/v0.1.0

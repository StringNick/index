### New

- **One command to start.** `zrowui new my-app` makes an app that runs, a test for it, and the skills for a coding agent. `install.sh` brings the tool and Blood.
- **zrowui is a dependency like any other.** `blood pkg add` with a Git address works, with no copy of the repository beside your app.
- **An app opens with one line of setup.** `zrowui_ui.Desktop` brings windows, sound, tray and panels. `zrowui_ui.Headless` is the same for tests and tools. It was a list of 10 to 16 names.
- **The browser draws your shaders.** Views with a shader, a blur or a picture look the same in a page as in a window.
- **Typed text reaches the app.** With `run_text`, `update` gets what was written in a field as a string.
- **`Mod+K` means the key people expect.** Cmd on a Mac, Ctrl on Windows and Linux.
- **Grids with rows of any height.** `VirtualGridState` keeps the place and the heights, and builds only what is in sight.
- **Longer gradients.** `with_background_gradient` takes 2 to 32 stops.
- **Animated WebP** plays, with its rotation and colour profile.

### Faster

- **A font is searched for once.** A view with hundreds of different numbers in every frame takes about a third less work.
- **A window at rest sleeps.** The timer that ran 60 times a second is gone, and a waiting tooltip no longer draws frames.
- **A list that your code scrolls is built once in each frame.** It was twice.
- **A changed frame is laid out once.** It was twice.
- **Sending events allocates nothing.** Each batch used to take 131 KiB.
- **Long lists find a row in a few steps,** also when every row has its own height.
- **The terminal draws the lines you see,** not the 65,000 behind them.

### Safer

- **A password stays in its field.** Screen readers and other apps get an empty value.
- **An update must be signed and newer.** A build with a throwaway signature, or an older one, is refused.
- **Web views check the whole address.** Tricks with a backslash, a user name or `data:` no longer pass the list of allowed sites.
- **Shaders from a file are read before they run.** Endless loops and raw memory are refused.

### Fixed

- **Cards keep their row while they move.** When padding, gaps or sizes changed with a spring, a full row could break for a few frames and jump back.
- **The words of a button stay on one line** when a spring makes the button a little too narrow.
- **A button in Cyrillic or Chinese is as wide as its letters.** It was two or three times wider.
- **The search of the inspector** finds words that are not in Latin letters.

### Before you update

- The tool is called `zrowui` now. It was `zrowui-cli`.
- An unknown key in `zrowui.pack.json` is an error now. So is an unknown flag of `zrowui`, which ends with code 2.
- Trying updates with an unsigned local build? Call `check_staged_dev` instead of `check_staged`.
- A gradient in `Style` holds 4 stops. For more, use `with_background_gradient` on the view.
- Tests that press the tray icon need `tray.set_automation(true)` first.
- Custom effects go through a stricter check. Run `effect_program_check` on them.

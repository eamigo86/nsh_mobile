# Wave of light when a task is completed

Locator: `odd/tasks/nsh-completion-wave.md` · Engram mirror: `odd/nsh-completion-wave/tasks` (project `exact_mobile`)

## Objective

Completing a task sends a ring of light from the place the user pressed: it bends and blurs the page as it crosses the
screen and leaves colour on the edges, as the Action Button of <https://liquidglass.onemorethink.dev/docs/action-button>
does when its action ends.

## Why

The user asked for that effect, saw it working in NSH on iOS and Android in a separate test project, and asked to bring it
into the app (2026-12-16).

## Scope and constraints

- Where: the checkbox in Tasks and the Complete action of Home's "Up next" rows (tap, full swipe, accessibility action).
  Not when a task goes back to not done.
- It does not block: the change waits only for the pressed view's place to be read (it may take the view away), and the
  layer takes no touches.
- None with reduced motion, nor where the platform draws no shaders.
- One wave at a time: a new completion replaces the one before, so the cost has a ceiling.
- `ui/wave.ts` is the shader ported from Distortion Waves by Jakub Antalik (MIT); its notice stays in the file.
- No new dependency. `native/` sources untouched.
- TDD: strict (project setting). Runner: `make check`, `make test`.
- Devices: back up the iOS data first; "Zcccx" (iOS) and "assSs" (Android, Exact app) stay as they are. Taps and swipes
  only on the Android emulator. Temporary tasks are removed afterwards.
- Delivery: work-unit commits on `feat/completion-wave`; merge and push are the user's call. About 600 lines, 200 of them
  the ported shader: over the 400 forecast, kept in one piece because this repository merges without pull requests.

## Tasks

- [x] T1 The wave layer and its two triggers, RED then GREEN (route: inline; one non-trivial file, the rest are a copied
  shader and one-line calls)
- [x] T2 `make check` and `make test` (route: inline)
- [x] T3 iOS simulator and Android emulator: both triggers, light and dark, the tab bar under the wave (route: inline)
- [x] T4 What it costs to draw: frames, GPU and memory with and without it (asked by the user on 2026-12-16; route: inline)
- [x] T5 README, DESIGN.md and this doc (route: inline)

## Acceptance criteria

- Completing a task from Tasks or Home shows one wave leaving the pressed place; it ends by itself and leaves nothing.
- Unchecking, deleting and editing show none; with reduced motion there is none.
- `make check` and `make test` pass with no skipped test; the user's data is intact on both devices.

## Verification

- T1 RED: 4 of 6 tests failed with no wave; GREEN after the layer. Later RED then GREEN, each from a defect seen on a
  device: the row gone before its place was read, the glass, the glass coming back late, the warm-up.
- T2: `make check` passes; `make test`: `122 tests: 122 passed, 0 failed (22.4s)`, 8 of them new (`Wave.test.tsx`).
- T3, on a throwaway copy with another `id` and its own tasks, removed afterwards. iOS 26.5 simulator and Android API 35
  emulator: the checkbox and the full swipe, light and dark. iOS also: the Active filter (the row goes at once) and a
  second task completed during a wave (the touch goes through, the new wave replaces the first).
- The packaged app was then installed over the user's on both: on iOS `todo.sqlite` SHA-1 unchanged; on Android the
  wave played for a temporary task, deleted afterwards, with no shader warning in the log.
- T4, iOS simulator on an M3 Max: 60 fps, 0 dropped; the app's CPU 7-13% of one core with two short peaks near 30% (a
  picture of the page each); memory 25 -> 37 MB, back to 25 at the end; the Mac's GPU about 30 points over idle, against 3
  or 4 for a scroll. Android emulator: about 50 fps recorded, 13 janky frames of 491 (2.65%), memory 125 -> 170 MB and back.
- Not checked: a physical device (its frame rate, heat and battery), VoiceOver and TalkBack, the Complete button by tap on
  a device (covered by a test), the web and desktop targets.

## Findings

- NSH 0.10.0 takes the picture for `sample_backdrop` on iOS with `renderInContext:` (`nsh-platform-ios/src/shader.rs`),
  so it differs from the screen in two ways, neither reported to NSH yet:
  1. Native glass is not drawn: the filter strip came out black and the tab bar vanished. Here: the layer lies under the
     tab bar, and `glassStyle()` is a plain tint on iOS while the page bends. Android draws its glass in the picture.
  2. Layers are drawn in tree order, not by `zPosition`: the background gradient of a view covers its children (Home's hero
     and the avatar looked washed out). Here: the gradient is a view of its own, before the content.
- `measure()` answers once the turn's changes are laid out, so it must come before a change that removes the view. On iOS
  the SQLite write was already applied by then; a fake database that answers later hid it from the tests.
- The first use of the shader after an install took 1.4 s on iOS, against 0.1 s later, hence the warm-up.
- The headless runner never fires `onReady`, and ends animations at each step unless the clock is paused.
- The shader of the test project read past the edges of the page (black); it showed only over a light background.

## Progress

T1-T5 done: `233d68e`, merged into `main` by fast-forward and pushed on 2026-12-16 (`make check` clean, 122 tests pass on
`main`). Next: the user's decision on reporting the two findings about the iOS picture to NSH. Not checked yet: a physical
device.

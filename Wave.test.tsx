// The wave of light that leaves the pressed place when a task is completed.
import { expect, test } from "nsh/test";
import type { App } from "nsh/test";
import { ACTION_WIDTH } from "./ui/swipe";
import { BENDS_MS, WAVE_MS } from "./ui/wave";
import { READY_MS, WARM_UP_MS } from "./ui/wave-layer";
import { KEY, launchApp } from "./testing";

const task = (id: string, title: string, done = false) => ({ id, title, notes: "", categoryId: "", due: "", time: "", done });
// Tasks in Storage change within the press itself, so a completed row is gone at once: the wave needs its place before.
const STORAGE = {
  [KEY]: JSON.stringify({ onboarded: true, tasks: [task("1", "Water plants"), task("2", "Pay rent"), task("3", "Old one", true)], categories: [] }),
};
const launch = (reducedMotion = false) => launchApp({ storage: STORAGE, reducedMotion, clock: {} });
const waves = (app: App) => app.shows("id:wave");

test("checking a task in Tasks sends a wave, which ends by itself", async () => {
  const app = await launch();
  await app.openWithUrl("nshtodo://tasks");
  expect(waves(app)).toBe(false);
  await app.press("id:done-1");
  expect(waves(app)).toBe(true);
  await app.clock!.runFor(WAVE_MS + 1000);
  expect(waves(app)).toBe(false);
});

test("a second task completed during the wave sends its own", async () => {
  const app = await launch();
  await app.openWithUrl("nshtodo://tasks");
  await app.clock!.pause(); // Else each step ends the animations that run.
  await app.press("id:done-1");
  await app.clock!.runFor(WAVE_MS / 2);
  await app.press("id:done-2");
  await app.clock!.runFor(WAVE_MS * 0.75);
  expect(waves(app)).toBe(true);
  await app.clock!.runFor(WAVE_MS / 2);
  expect(waves(app)).toBe(false);
});

test("a task filtered out as it is completed still sends a wave", async () => {
  const app = await launch();
  await app.openWithUrl("nshtodo://tasks");
  await app.press("id:chip-active");
  await app.press("id:done-1");
  expect(app.shows("id:done-1")).toBe(false);
  expect(waves(app)).toBe(true);
});

test("a task set back to not done sends no wave", async () => {
  const app = await launch();
  await app.openWithUrl("nshtodo://tasks");
  await app.press("id:done-3");
  expect(waves(app)).toBe(false);
});

test("Complete on Home sends a wave, by its button and by a full swipe; Delete does not", async () => {
  const app = await launch();
  await app.drag("id:upnext-1-row", { x: ACTION_WIDTH });
  await app.press("id:upnext-1-complete");
  expect(app.shows("id:upnext-1")).toBe(false);
  expect(waves(app)).toBe(true);
  await app.clock!.runFor(WAVE_MS + 1000);
  expect(waves(app)).toBe(false);
  await app.drag("id:upnext-2-row", { x: 300 });
  await app.waitFor("id:wave");

  const other = await launch();
  await other.drag("id:upnext-1-row", { x: -300 });
  await other.waitFor("id:upnext-1", { state: "gone" });
  expect(waves(other)).toBe(false);
});

// iOS leaves the system's glass out of the picture of the page that the wave bends: it would come out black.
test("glass is a plain tint while a wave bends the page", async () => {
  const app = await launch();
  await app.openWithUrl("nshtodo://tasks");
  const tint = () => app.viewStyle("id:chip-active")?.backgroundColor;
  expect(tint()).toBeUndefined();
  await app.clock!.pause();
  await app.press("id:done-1");
  expect(tint()).toBeDefined();
  await app.clock!.runFor(BENDS_MS + READY_MS + 50);
  expect(tint()).toBeUndefined();
});

// Built at the first wave, the shader made it start late: 1.4 s on a first launch on iOS.
test("the shader is built as the app opens, and not kept", async () => {
  const app = await launch();
  expect(app.shows("id:wave-warm-up")).toBe(true);
  await app.clock!.runFor(WARM_UP_MS + 50); // The runner draws no shader, so nothing says it is ready.
  expect(app.shows("id:wave-warm-up")).toBe(false);
});

test("with reduced motion there is no wave", async () => {
  const app = await launch(true);
  expect(app.shows("id:wave-warm-up")).toBe(false);
  await app.openWithUrl("nshtodo://tasks");
  await app.press("id:done-1");
  expect(waves(app)).toBe(false);
});

// Shared by the tests: opens the app as a returning user (the onboarding is already done) with reduced
// motion, so the splash is a short fade, and waits for it to leave. Pass `storage` for another start.
import { open } from "nsh/test";
import type { OpenOptions } from "nsh/test";

export const KEY = "exact-todo";
export const RETURNING = { [KEY]: JSON.stringify({ onboarded: true }) };

/** Tasks and categories in the `Storage` blob, unless the test brings a `Db` of its own. A headless app has a data directory
 * since NSH 0.12, and the crate keeps one connection for the whole run, so the real one would carry rows between tests. */
export function withoutDb(modules?: OpenOptions["modules"]): OpenOptions["modules"] {
  const refuse = () => {
    throw new Error("no database in this test");
  };
  return { ...modules, "nshtodo/native": { "Db.open": refuse, ...modules?.["nshtodo/native"] } };
}

export async function launchApp(options: OpenOptions = {}) {
  const app = await open("./App.tsx", { storage: RETURNING, reducedMotion: true, ...options, modules: withoutDb(options.modules) });
  await app.waitFor("id:splash", { state: "gone" });
  return app;
}

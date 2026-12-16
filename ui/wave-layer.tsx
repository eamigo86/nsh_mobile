// The layer the wave of light crosses the screen in. `sendWave` starts one from a view; the layer is in the tree only
// while a wave runs, takes no touches, and shows nothing with reduced motion or where the platform draws no shaders.
import { createAnimatedValue, platform, reduceMotion, Shader, shadersAvailable, signal, type ViewRef } from "nsh";
import { BENDS_MS, WAVE, WAVE_MS } from "./wave";

// The waves to draw: none or one, as a list so that a new one gets a layer and a progress of its own.
const waves = signal<{ id: number; button: number[] }[]>([]);
let sent = 0;
const bending = signal(0); // The wave that bends the page now, or 0.
export const READY_MS = 600;
export const WARM_UP_MS = 10_000;
// The corners of the screen, past which nothing is lit: those of recent iPhones; square elsewhere.
const CORNER = platform.os === "ios" ? 62 : 0;

/** Whether the page shows as the picture of it that a wave bends. */
export const waveBends = () => bending() !== 0;

/** Makes `change` and sends a wave from `view`, in place of one still running. The place is read first, as the change may
 * take `view` away; `change` runs a moment later, so it must not read a row that a list may have reused by then. */
export async function sendWave(view: ViewRef, change: () => void) {
  if (reduceMotion() || !shadersAvailable()) return change();
  const at = await view.measure().catch(() => null);
  change();
  if (!at) return;
  const { width, height } = at.bounds.size;
  bending.set(++sent);
  waves.set([{ id: sent, button: [at.pagePosition.x + width / 2, at.pagePosition.y + height / 2, width / 2, height / 2] }]);
}

/** Goes over everything the wave crosses and under the system tab bar, which iOS draws in a glass of its own. */
export function WaveLayer() {
  // A clear point that builds the shader ahead of the first wave (1.4 s on a first launch on iOS), and then goes: while a
  // shader that reads the page is there, each change of the page takes a picture of it.
  const cold = signal(!reduceMotion() && shadersAvailable());
  const warm = () => cold.set(false);
  setTimeout(warm, WARM_UP_MS);
  return (
    <>
      <If when={cold()}>
        <Shader
          testID="wave-warm-up"
          source={WAVE}
          uniforms={{ button: [0, 0, 0, 0], corner: 0, progress: 0 }}
          onReady={warm}
          onError={warm}
          accessibilityElementsHidden
          style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, pointerEvents: "none" }}
        />
      </If>
      <Each of={waves()} key={(w) => w.id}>
        {(wave) => <Wave id={wave().id} button={wave().button} />}
      </Each>
    </>
  );
}

function Wave(props: { id: number; button: number[] }) {
  const { id } = props;
  const progress = createAnimatedValue(0);
  const straighten = () => {
    if (bending() === id) bending.set(0);
  };
  const end = () => {
    straighten();
    waves.set(waves().filter((w) => w.id !== id));
  };
  // The wave leaves once the shader draws (the first one of a run builds its pipeline), or anyway after a while, so
  // that the layer always ends.
  let left = false;
  const leave = () => {
    if (left) return;
    left = true;
    setTimeout(straighten, BENDS_MS);
    void progress.timing(1, { duration: WAVE_MS, easing: "linear" }).then(end);
  };
  setTimeout(leave, READY_MS);
  return (
    <Shader
      testID="wave"
      source={WAVE}
      uniforms={{ button: props.button, corner: CORNER, progress }}
      onReady={leave}
      onError={end}
      accessibilityElementsHidden
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, pointerEvents: "none" }}
    />
  );
}

// The wave that leaves the button when its action succeeds and crosses the screen: a ring that bends and blurs the page as
// it passes, with light on its front, colour left on the edges of the screen and specks behind it.
//
// Ported to one WGSL shader from Distortion Waves 0.1.0 (the "center" wave, with its numbers) by Jakub Antalik,
// as Liquid Glass UI plays it behind its Action Button (github.com/bilalgursen/liquid-glass, MIT).
//
// MIT License. Copyright (c) 2026 Jakub Antalik.
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
// documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
// persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and
// this permission notice shall be included in all copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
// WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
// COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
// OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

/** How long the wave takes, in milliseconds: `progress` goes from 0 to 1 evenly over it. */
export const WAVE_MS = 4180;
/** For how long it bends the page, with a margin; after that only its light is left. */
export const BENDS_MS = 2300;

type RGB = [number, number, number];
const DEEP: RGB = [11, 63, 184];
const VIVID: RGB = [10, 108, 255];
const LIGHT: RGB = [90, 169, 255];
const PALE: RGB = [214, 233, 255];
const half = (a: RGB, b: RGB) => a.map((v, i) => (v + b[i]) / 2) as RGB;

/** An sRGB colour in OKLab, as WGSL: colours are mixed there, so that blues do not turn grey on the way. */
function oklab(color: RGB): string {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  return `vec3f(${lab.map((v) => v.toFixed(5)).join(", ")})`;
}

const PALETTE = [VIVID, LIGHT, DEEP, PALE, VIVID, half(LIGHT, PALE), half(VIVID, DEEP)];

/** The source of a `Shader` that lies over the whole screen. It is clear until the wave leaves and always clear over the
 * button, so the page under it shows through. (A `ScreenEffect` hides the page on iOS until its first frame is ready.)
 * `button` is where the wave leaves from: its centre and half its size, in points of the screen; `corner` is the radius
 * of the screen's corners. */
export const WAVE = /* wgsl */ `
struct Uniforms { button: vec4f, corner: f32, progress: f32 }

const PI: f32 = 3.14159265;
const DURATION: f32 = ${WAVE_MS / 1000};
const GATHER: f32 = 0.25;        // the page is drawn towards the button this long before the ring leaves
const TRAVEL: f32 = 3.43;
const SWELL: f32 = 13.2;         // how far the ring is from round

fn hash(cell: vec2f) -> f32 {
  let h = bitcast<vec2u>(vec2i(cell)) * vec2u(1597334677u, 3812015801u);
  let n = (h.x ^ h.y) * 1597334677u;
  return f32(n >> 8u) / 16777216.0;
}

fn rounded(p: vec2f, half_size: vec2f, radius: f32) -> f32 {
  let q = abs(p) - half_size + vec2f(radius);
  return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

// The page at p; past the edges of the screen, where there is no page, the edge goes on.
fn page_at(p: vec2f) -> vec3f {
  return sample_backdrop(clamp(p, vec2f(0.5), nsh.size - vec2f(0.5)) / nsh.size).rgb;
}

// The page at p, blurred by a Gaussian of radius points: taps on a spiral, turned from one pixel to the next.
fn page(p: vec2f, radius: f32) -> vec3f {
  if (radius < 0.4) { return page_at(p); }
  let turn = hash(floor(p * nsh.scale)) * 2.0 * PI;
  var sum = vec3f(0.0);
  var weight = 0.0;
  for (var i = 0; i < 20; i++) {
    let k = (f32(i) + 0.5) / 20.0;
    let r = sqrt(k) * 2.2;
    let a = f32(i) * 2.399963 + turn;
    let w = exp(-0.5 * r * r);
    sum += page_at(p + vec2f(cos(a), sin(a)) * r * radius) * w;
    weight += w;
  }
  return sum / weight;
}

fn palette(u: f32) -> vec3f {
  var colors = array<vec3f, 7>(${PALETTE.map(oklab).join(", ")});
  let x = fract(u) * 7.0;
  let i = min(i32(x), 6);
  return mix(colors[i], colors[(i + 1) % 7], smoothstep(0.0, 1.0, fract(x)));
}

fn to_srgb(lab: vec3f) -> vec3f {
  let l = pow(max(lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z, 0.0), 3.0);
  let m = pow(max(lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z, 0.0), 3.0);
  let s = pow(max(lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z, 0.0), 3.0);
  let linear = clamp(vec3f(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s), vec3f(0.0), vec3f(1.0));
  return select(1.055 * pow(linear, vec3f(1.0 / 2.4)) - vec3f(0.055), 12.92 * linear, linear < vec3f(0.0031308));
}

// color with that much alpha over below, both with their alpha multiplied in.
fn over(below: vec4f, color: vec3f, alpha: f32) -> vec4f {
  return vec4f(color * alpha, alpha) + below * (1.0 - alpha);
}

fn shade(uv: vec2f) -> vec4f {
  if (uniforms.progress <= 0.0 || uniforms.progress >= 1.0) { return vec4f(0.0); }
  let p = uv * nsh.size;
  let source = uniforms.button.xy;
  let start = uniforms.button.w;

  // Where the wave is now.
  let t = uniforms.progress * DURATION;
  let since = t - GATHER;
  let x = clamp(since / TRAVEL, 0.0, 1.0);
  let moved = 1.0 - pow(1.0 - x, 5.0);
  let gathered = smoothstep(0.0, GATHER, t);
  let settling = 1.0 - smoothstep(0.2, 0.55, x);
  let reach = length(max(source, nsh.size - source));
  let end = reach + SWELL + 160.0;
  let radius = select(start + 33.6 * (1.0 - gathered), mix(start, end, moved), since >= 0.0);
  let energy = smoothstep(0.0, 0.05, x) * settling;
  let gravity = 14.4 * gathered * (1.0 - smoothstep(0.0, 0.22, since));
  let glow = smoothstep(0.0, 0.07, x) * settling;
  let rim = 0.6 * smoothstep(0.0, 0.1, x) * (1.0 - smoothstep(0.9, 1.0, uniforms.progress));

  // How far p is ahead of the ring (behind it: negative), and which way is out.
  let away = p - source;
  let r = max(length(away), 1.0);
  let out = away / r;
  let turn = atan2(away.y, away.x);
  let wobble = 0.62 * sin(2.0 * turn + t * 1.1) + 0.38 * sin(3.0 * turn - t * 1.5 + 1.7);
  let d = r - radius + SWELL * smoothstep(0.0, 0.3, moved) * wobble;
  // The button itself is left out, and the wave grows into its full strength a little way from it.
  let off_button = rounded(away, uniforms.button.zw, start);
  let clear_of_button = smoothstep(4.0, 16.0, off_button);
  let held = smoothstep(4.0, 44.0, off_button);

  // The page, pushed out by the ring and drawn in by the button, and blurred around the ring. Once nothing bends it, the
  // page itself shows through: it is live, and the picture of it costs nothing.
  let u = d / (90.0 * select(1.5, 0.85, d > 0.0));
  let pushed = out * energy * 20.4 * exp(-u * u) * held;
  let drawn = out * gravity * exp(-r / 900.0) * held;
  let b = d / select(144.0, 54.0, d > 0.0);
  var result = vec4f(0.0);
  if (energy > 0.0 || gravity > 0.0) {
    result = vec4f(page(p - pushed + drawn, energy * 10.8 * exp(-b * b) * held), 1.0);
  }

  // The light on the ring.
  let off_screen = rounded(p - nsh.size * 0.5, nsh.size * 0.5, uniforms.corner);
  let inset = max(-off_screen, 0.0);
  let on_screen = step(off_screen, 0.0); // Past the rounded corners nothing is lit.
  let lobes = 0.5 + 0.5 * sin(2.0 * turn + t * 1.4) * cos(turn - t * 0.7 + 1.2);
  var band = 0.0;
  if (d >= 0.0) {
    let k = max(1.0 - d / 78.0, 0.0);
    band = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
  } else {
    band = pow(1.0 - clamp(-d / (180.0 * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
  }
  band *= glow * 0.6 * mix(0.6, 1.0, exp(-inset / 140.0)) * held;

  // The colour it leaves on the edges of the screen, uneven along them, until it clears from the button outwards.
  let center = (p - nsh.size * 0.5) / nsh.size;
  let around = atan2(center.y, center.x);
  let lump = 0.5 + 0.5 * sin(around * 3.0 + t * 0.7) * cos(around * 2.0 - t * 0.5 + 0.9);
  let edge = inset / (14.0 * (0.25 + 2.4 * lump * lump));
  let reached = 1.0 - smoothstep(-55.0, 39.0, d);
  let cleared = mix(start - 206.0, reach + 219.0, smoothstep(0.0, 1.0, (since + 0.35) / 2.51));
  let line_cleared = mix(start - 206.0, reach + 219.0, smoothstep(0.0, 1.0, (since - 0.61) / 3.0));
  let rim_a = exp(-edge * edge) * reached * smoothstep(-206.0, 206.0, r - cleared) * rim * on_screen;
  let line_a = (1.0 - smoothstep(0.75, 1.5, inset)) * reached * smoothstep(-206.0, 206.0, r - line_cleared) * rim * 0.9 * on_screen;

  // Its colour: the palette flowing round it, paler ahead, deeper behind, white hot just behind the front.
  var lab = palette(0.62 + turn / (2.0 * PI) + t * 0.13 + d * 0.0015);
  lab = mix(lab, ${oklab(PALE)}, 0.5 * exp(-pow(abs((d - 30.0) / 50.0), 2.0)));
  lab = mix(lab, ${oklab(DEEP)}, 0.5 * exp(-pow(abs((d + 84.0) / 72.0), 2.0)));
  lab = vec3f(lab.x, lab.yz * 1.22);
  lab = mix(lab, vec3f(0.99, 0.0, 0.0), 0.7 * exp(-pow(abs((d + 8.0) / 26.0), 2.0)));
  lab = mix(lab, palette(around / (2.0 * PI) + t * 0.27 + inset * 0.0012), rim_a / (rim_a + band + 0.0001));
  let light = 1.0 - (1.0 - band) * (1.0 - rim_a);
  result = over(over(result, to_srgb(lab), light), vec3f(1.0), line_a);

  // Specks of light left behind it, each in a cell of its own, coming and going.
  let cell = floor(p / 16.0);
  let h = hash(cell);
  let spot = (cell + 0.2 + 0.6 * vec2f(hash(cell + 71.0), hash(cell + 137.0))) * 16.0;
  let speck = step(0.9, h) * (1.0 - smoothstep(0.5, 1.3, distance(p, spot))) * (0.5 + 0.5 * sin(t * 3.0 + h * 400.0));
  let lasting = smoothstep(0.0, -30.0, d) * exp(min(d, 0.0) / 260.0) * (1.0 - smoothstep(0.55, 0.95, uniforms.progress));
  result = over(result, vec3f(0.8, 0.9, 1.0), speck * lasting * 0.9);
  return vec4f(result.rgb / max(result.a, 0.0001), result.a * clear_of_button);
}`;

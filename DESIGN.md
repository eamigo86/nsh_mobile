# NSH Todo: design notes

Port of the Exact Todo app. Warm Paper palette lives in `theme.json` (light and dark); presentation code uses
tokens only. Controls live in `ui/` (button, chip, card, checkbox, field, sheet, ring, icon); pages in `pages/`.

## Motion inventory

| Change | Tool and tokens | Reduced motion |
|---|---|---|
| Press on buttons, chips, checkbox, swatches | `transition-transform` + `active:scale-95`, 150ms ease-out (`ui/motion.ts`) | instant, no scale |
| Chip selected (glass to accent) | `transition-colors`, 150ms | instant |
| Checkbox checked | indicator colour transition, 150ms | instant |
| Task completed (the checkbox in Tasks, Complete on Home) | a wave of light from the pressed place (`ui/wave-layer.tsx`, shader in `ui/wave.ts`), 4.2 s; it takes no touches and delays nothing; one at a time | none |
| Text-only controls, row open | opacity wash, 150ms | instant |
| Sheets (task, category, pickers, row menu) | native sheet presentation of `nsh/base` | system's |
| Tab change | the system tab bar; page swap is instant (no motion: a content swap, not a place change) | n/a |
| Progress ring, counters | no motion: values change a few times a day | n/a |
| Row removed / added | no motion: `List` updates in place (LayoutAnimation is future work) | n/a |
| Splash (`ui/splash.tsx`) | `createMotion` per layer in one `Animated.parallel`: tile scale 0.6 -> 1.06 -> 1 and fade (450 ms), two lines `scaleX` (250 ms), check mark as a canvas stroke with an animated `lineDashOffset` (300 ms), name rise and fade (300 ms), then a 250 ms fade out; about 1.5 s | logo at rest at once, 400 ms hold, 200 ms plain fade |
| Onboarding step change | `Carousel` scrolls natively (swipe, Next, dots); `LayoutAnimation.easeInEaseOut` for the page dot's width | carousel scrolls at once; no layout animation |
| Appearance | `setColorScheme`; colours are tokens, so views repaint with the scheme | n/a |

## Wave of light

`sendWave(view, change)` reads where `view` is, makes `change` and sends a wave from there. The layer is a full-screen
`Shader` that bends and blurs a picture of the page (`sample_backdrop`) for the first 2.3 s, then only draws light over the
page; it is mounted only while a wave runs. The shader is built as the app opens. On iOS the picture is not quite the
screen, so:

- it has no native glass: the layer lies under the system tab bar, and `glassStyle()` gives the plain `glass-still` tint
  while `waveBends()`. Any new glass must go through `glassStyle()`;
- it draws the background gradient of a view over its children: put a gradient in a view of its own, before the content.

`renderScale` on the `Shader` is the knob if a phone drops frames; the page gets softer while it bends.

## Market tab

A live BTC-USD candlestick chart (Coinbase public REST for 300 minutes of history, WebSocket `ticker` for live ticks).
`market.ts` holds the pure logic (rows, ticks, window, scale, gesture maths), `feed.ts` the reconnecting socket,
`market-store.ts` the signals (ticks reach them about once a second), `ui/candles.tsx` the canvas and its gestures,
`pages/Market.tsx` the header and the buttons. The feed runs only while the page is mounted (the tab is shown).
`up` and `down` are theme tokens. Capabilities list the two Coinbase hosts under `network`.

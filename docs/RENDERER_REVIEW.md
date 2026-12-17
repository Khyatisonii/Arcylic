# Wet acrylic paint review

Issues [#4](https://github.com/Khyatisonii/Arcylic/issues/4) and [#10](https://github.com/Khyatisonii/Arcylic/issues/10) share a Canvas 2D renderer. The baseline is [41ba18c](https://github.com/Khyatisonii/Arcylic/commit/41ba18c3bdd93e3f15291cfebb2da54b47989156), including the white plate and one-unit gestures.

## Compare the scenes

The same input trace, canvas size and device scale are used per row. The images are cropped around the plate to exclude unrelated controls. Each individual gesture contributes one unit. All screenshots show settled paint.

| Scene | Before | After |
| --- | --- | --- |
| Red tap | ![Red tap before](screenshots/renderer/before/red.png) | ![Red tap after](screenshots/renderer/after/red.png) |
| Blue tap | ![Blue tap before](screenshots/renderer/before/blue.png) | ![Blue tap after](screenshots/renderer/after/blue.png) |
| Green loop | ![Green loop before](screenshots/renderer/before/loop.png) | ![Green loop after](screenshots/renderer/after/loop.png) |
| Purple figure-eight | ![Purple figure-eight before](screenshots/renderer/before/eight.png) | ![Purple figure-eight after](screenshots/renderer/after/eight.png) |
| Red and yellow | ![Red and yellow before](screenshots/renderer/before/pair.png) | ![Red and yellow after](screenshots/renderer/after/pair.png) |
| Add blue | ![Add blue before](screenshots/renderer/before/trio.png) | ![Add blue after](screenshots/renderer/after/trio.png) |
| Undo blue and replay | ![Undo blue and replay before](screenshots/renderer/before/undo.png) | ![Undo blue and replay after](screenshots/renderer/after/undo.png) |
| Toss half | ![Toss half before](screenshots/renderer/before/half.png) | ![Toss half after](screenshots/renderer/after/half.png) |
| Purple and blue in portrait | ![Purple and blue in portrait before](screenshots/renderer/before/portrait.png) | ![Purple and blue in portrait after](screenshots/renderer/after/portrait.png) |
| Rotate to landscape | ![Rotate to landscape before](screenshots/renderer/before/landscape.png) | ![Rotate to landscape after](screenshots/renderer/after/landscape.png) |
| Return to portrait | ![Return to portrait before](screenshots/renderer/before/restored.png) | ![Return to portrait after](screenshots/renderer/after/restored.png) |

## Rendering and invariants

[PaintRenderer](../src/app/features/game/services/paint-renderer.ts) receives a pigment RGB, engine mix RGB, remaining fraction, history index and paths. All data flows from the game into rendering. No image readback is used for scoring. Gesture completion, cancellation, history and the plate boundary remain in the existing service and component.

- Each segment sweeps a rounded profile. A maximum mask combines overlapping samples from one gesture. Smooth deterministic waves vary the shoulders and surface slopes without drawing outlines or stamping repeated dots.
- The working layer blends unlit pigment and the engine mix in contact areas. Adjacent heights determine the direction of the surface normal. One upper-left light creates broad highlights and smaller bright reflections. Two CSS shadows provide contact and falloff below the paint.
- During a drag only dirty bounds and their shading margins are processed. Commit copies those bounds into the stable layer. Cancellation restores them. A 190 ms change in slope lighting mimics settling, limited to the active footprint. Reduced motion skips it. Animation stops at rest.
- Undo, resize and Toss Half rebuild from normalized history and shade once. Toss Half shrinks the footprint and relief. The visible footprint can change overlap on rotation because the width scales with the smaller canvas dimension. The recipe and score stay identical.

## Measurement method

Run `npm.cmd run build`, then `node e2e/render-review.mjs after` with Chrome installed. To regenerate the baseline use the same harness with `before` against a build of 41ba18c. The harness overwrites the chosen screenshot and measurement directory. It uses synthetic pointer events for reproducible paths and bypasses native capture only within that page. The Playwright suite separately tests real browser capture, emulated pen and touch, clipping, cancellation and rotation.

Headless Chrome 159 on Windows, 2× device scale, desktop 960 × 900 and mobile emulation 375 × 812. Single local runs on the same machine. The mobile viewport uses the desktop CPU. These are indicative measurements, not physical phone results. Initial load includes local route handling and browser startup of the app up to canvas visibility. Frame intervals cover 120 animation frames of continuous painting. Deposit timings measure synchronous dispatch of 50 overlapping taps alternating red and blue. Total excludes inter-frame waits. Replay times measure synchronous width changes to 90% and back, including a complete replay each time. Ten Undo operations follow Toss Half. These timings exclude deferred GPU work and frame presentation.

| Time in ms | Desktop before | Desktop after | Mobile emulation before | Mobile emulation after |
| --- | ---: | ---: | ---: | ---: |
| Initial canvas visibility | 222 | 195 | 134 | 137 |
| Drag frame median / p95 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 16.9 |
| Overlapping deposit median / p95 | 0.4 / 1.0 | 3.1 / 6.0 | 0.4 / 0.8 | 2.4 / 3.2 |
| 50 deposits, summed dispatch | 24.9 | 172.0 | 23.1 | 122.7 |
| Resize and replay 50, shrink / restore | 2.0 / 2.4 | 46.2 / 33.9 | 2.4 / 1.6 | 21.2 / 23.9 |
| Toss Half | 2.6 | 18.0 | 1.4 | 14.0 |
| Undo median / p95 | 0.5 / 0.8 | 15.9 / 17.9 | 0.7 / 1.1 | 12.0 / 14.5 |

Raw observations are in the [before](screenshots/renderer/before) and [after](screenshots/renderer/after) directories. Paired arrays report median and 95th percentile, except replay which reports the two width changes.

## Costs and limitations

Relief is bounded to approximately 540,000 samples and up to 1.25 samples per CSS pixel. Two layers each use 9 bytes per sample. The footprint and output image each add 4 bytes. The resulting 26 bytes per sample cost about 13.4 MiB at the cap, plus a 64 KiB wave table, backing canvases, browser compositing and variable-length history. These are allocation estimates, not measured process memory. The final canvas retains its device-pixel dimensions and plate clip.

The tradeoff is greater CPU cost for deposit and replay, particularly large, long paths. At large dimensions the relief buffer is scaled up and the silhouette can soften. Full history replay remains linear in the work required to draw all segments. The resolution cap is the fallback for large or dense screens. The observed continuous frame intervals support keeping Canvas 2D without a WebGL dependency. Validate on a physical mid-range phone before claiming the proposed 33 ms mobile budget.

This models the look of wet material. There is no fluid transport, drying or true 3D geometry. The mix at crossings uses the same running recipe as the game. The engine still scores all deposits, including visually separate ones.

## PR #13 lifecycle and Android readiness review

Preview and 190 ms settling callbacks now carry a generation number. Cancellation invalidates it even if the browser has already delivered a callback. Frame ID zero is valid. Clear cancels work and leaves the renderer reusable. Destruction permanently stops scheduling and drawing. A settling callback checks that it still owns the deposit after drawing, before resetting the mask or scheduling another frame.

Six deterministic Angular tests exercise resize with replay on the same canvas, a new gesture followed by cancellation, clear, destruction with pending callbacks, destruction inside a draw and reduced motion. They deliberately invoke cancelled callbacks without relying on timer delays.

### Physical-device risks

The measurements above are from the original renderer comparison on desktop Chrome. Mobile viewport emulation does not establish Android performance.

- A diagonal sweep scans its bounding rectangle. Preview coalesces draws but still processes every input segment synchronously. A dense retrace can repeat the scan even where the mask rejects changes.
- During settling each frame shades the union rectangle for the entire gesture, potentially most of the relief buffer. The 190 ms duration limits animation time, not the cost of a single frame.
- Undo and Toss Half rebuild the remaining history synchronously. Repeated commands can compound replay time. History grows with sampled points even when paint overlaps.
- Each distinct backing size triggers allocation and replay. Rotation can produce intermediate sizes and transient memory pressure while prior buffers await garbage collection. Cancellation prevents obsolete draws but does not eliminate allocation cost.

Before setting a device budget, profile a physical mid-range Android phone in Chrome with long diagonal drags, dense loops, repeated Undo and Toss Half after 50 or more deposits, and rotations during settling. Record frame intervals, input delay, replay duration and peak memory. Check that quantities and normalized positions survive rotation. No physical Android measurements were collected in this review.

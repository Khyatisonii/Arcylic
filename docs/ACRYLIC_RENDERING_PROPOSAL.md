# Acrylic paint rendering proposal

**For review · A7 · P1**
Baseline [d79f4cb](https://github.com/Khyatisonii/Arcylic/tree/d79f4cbb6702411cbb5cc73019554c82488b0a93). This is a design for the static appearance of wet paint on the current canvas. No renderer has been changed or benchmarked.

## Decision requested

Approve a small Canvas 2D experiment that derives shading from a visual height map. A height map stores one thickness value per sample. The slope of that surface determines where light catches the paint. Compare it with the current renderer before committing to a full replacement.

This is the surface-shading part of [#4](https://github.com/Khyatisonii/Arcylic/issues/4). Leave animated settling and ASMR motion there. [#3](https://github.com/Khyatisonii/Arcylic/issues/3) owns the plate, rim, hit testing and clipping boundary. This experiment can run on the existing canvas. Keep the one-unit gesture contract delivered in [#5](https://github.com/Khyatisonii/Arcylic/issues/5).

## Reproduction and diagnosis

In the current Chrome production build at 960 × 780, drag Purple in a horizontal figure-eight. Repeat in Blue about 32 CSS pixels lower. Release and move the pointer away. Fine bands track both loops and cross through the centre. The broad interiors have nearly uniform brightness. The lines persist with the cursor gone.

In [PaintingEngineService.render](../src/app/features/game/services/painting-engine.service.ts), inspect these passes in order.

| Operation | Visible consequence |
| --- | --- |
| A circular dab or constant-width quadratic path with round caps | Uniform tubes and geometric ends, even when the hand changes direction. |
| Two widths of the same mixture using `source-atop`, then pure pigment using `destination-over` | The main overlap colour changes at the coverage boundary. The narrow feather does little to blend the interior. |
| Six translated thin paths behind the paint | Narrow strands peek out around the edge. |
| Six more translated white or dark paths using `source-atop` | The most visible defect. Each mark follows the entire gesture. Existing paint can receive these marks wherever the shifted path intersects it. Replaying layers preserves the stripes. |
| Radial rim and stroked white arc on taps, plus one CSS drop shadow on the whole canvas | Taps have a different lighting model from drags. The shadow follows the silhouette and conveys little about the height of a crossing. |

As a diagnostic control in the future experiment, capture the same gestures with only the translated strokes disabled. That should isolate the line artefact. It leaves the flat interior unresolved.

## Existing boundaries to preserve

- [PaintingCanvas](../src/app/features/game/components/painting-canvas.ts) captures the primary pointer and supplies normalized coordinates. The SVG brush is a separate overlay. Pointer samples shape the preview. Only release commits one unit. Cancellation and lost capture discard it.
- The painting service keeps a committed canvas, stroke history and a temporary preview. It schedules preview drawing through `requestAnimationFrame`. Undo, Trash, Toss Half and resizing replay normalized paths and remaining fractions. The current diameter is 16% of the smaller backing dimension, scaled by the square root of the fraction.
- [GameEngine](../src/app/features/game/services/game-engine.service.ts) supplies the mix HEX. [GameState](../src/app/core/services/game-state.service.ts) scores the committed recipe. Keep these authoritative. No texture sample, pixel brightness, path length or simulation time may affect quantities, badges, targets or scores.

## Proposed rendering pass

1. **Build one footprint per deposit.** Resample along path length at consistent spatial intervals. Stamp a smooth rounded profile with a gently flattened crown and steep, softened shoulders. Join stamps within one gesture by maximum coverage so dense sampling and retracing do not build a stack of beads. Use the same profile for taps and end caps. Vary radius slightly with smoothly interpolated noise tied to normalized position and a stable history index. Avoid fresh random values each frame.
2. **Accumulate relief.** Keep separate coverage, unlit colour and height buffers. Spread one visual deposit across its footprint, limiting tall peaks where separate deposits cross. Start with the existing fraction-based footprint scale and reduce relief when paint is halved. Never turn visual volume back into pigment units. Rebuild from history after undo or resize. Apply active paint to scratch buffers, then commit once or discard.
3. **Blend only in contact regions.** Preserve untouched paint. Use the new pigment on bare canvas and the engine-provided running mix in fully covered crossings. Interpolate between those colours across a soft band driven by both coverage masks. Use premultiplied alpha to prevent white fringes. Sample unlit colours so older reflections never become part of the next mix. Distant deposits must not be recoloured.
4. **Light the merged surface once.** Estimate local slopes from adjacent heights. Use one broad upper-left light, gentle ambient fill and a soft lower-right contact shadow from a blurred, offset coverage mask. Suppress the existing global shadow if it doubles the result. A broad reflection with a smaller bright core should break into patches along slopes. Keep the crown close to its unlit colour. Avoid solid white arcs, perimeter rings and path-following stripes.
5. **Add restrained texture.** Apply a small, stable variation to surface roughness and slope. Keep it below the contrast of the main highlights. Check black for crushed shadows and white for clipped highlights. Paint must look wet and rounded even at rest.

### Alternatives

| Option | Tradeoff |
| --- | --- |
| Canvas 2D height map and reusable typed arrays | First choice for the experiment. Works with existing replay and offline assets. CPU shading needs explicit bounds. |
| Cached gradient stamps or SVG/CSS filters | Useful low-cost comparison or fallback. Independent highlights on each stamp can produce repeating beads. CSS alone cannot shade internal crossings. |
| WebGL shader | Consider only if device measurements show CPU shading misses the budget. Adds texture upload, context-loss and fallback paths. A full fluid engine or large 3D dependency is outside scope. |

## Mobile performance plan

- Retain one scheduled frame per active update and stop work at rest. Cache committed relief and unlit colours. Restrict recomputation to affected tiles plus a halo for slope and shadow sampling. Invalidate the entire active footprint if its relief changes. Restore the previous preview bounds on cancellation.
- Start with one relief sample per CSS pixel on phones. Preserve high-resolution final edges. At 1,000 × 500 samples a 32-bit height field alone uses about 2 MB. Doubling both dimensions quadruples that cost. Reuse scratch arrays, cap the working area and avoid full-canvas readback per pointer sample.
- Measure the same 50-deposit sequence before and after, including a long looping drag, rapid taps, cancellation, repeated undo, halving and rotation. Record frame intervals, peak buffer bytes and replay latency. Proposed gates are 95th-percentile frame intervals below 33 ms on a representative mid-range phone and 20 ms on desktop during active dragging. Report device and browser. Emulation checks layout only.
- If slow, reduce relief resolution and shadow blur first, then compare cached shaded stamps. Keep input sampling, recipe accuracy and history unchanged. Do not claim device performance until measured.

## Expected file changes after approval

| File | Intended scope |
| --- | --- |
| `src/app/features/game/services/painting-engine.service.ts` | Delegate visual updates, replay, preview and cleanup. Preserve gesture and quantity semantics. |
| `src/app/features/game/services/paint-renderer.ts` (proposed) | Own footprint, relief, unlit colour, compositing, lighting and reusable buffers. Accept read-only visual inputs. |
| `src/app/features/game/components/painting-canvas.ts` | Adjust the canvas shadow only if needed. Keep capture, coordinates and the cursor independent. |
| `src/app/gameplay.spec.ts` and proposed `paint-renderer.spec.ts` | Verify unlit colours, rendering determinism, compositing and unchanged recipe behaviour. |
| `e2e/game.spec.ts` and approved visual baselines | Exercise real input, capture fixed scenes and compare desktop/mobile renderings. |

No planned edits to colour mixing, scoring, target generation, storage or the eight-pigment palette.

## Acceptance and test plan

- [ ] Review paired captures of a single dab, a long curved stroke, the two figure-eights above, red over yellow, white over black and two separated colours. Inspect at normal size and 2×. Require organic edges, raised rounded shoulders, soft contact shadows and broken highlights. Reject dominant parallel tracks, closed outline rings, stamp seams or repeating beads.
- [ ] Inspect a crossing before, during and after release. The transition is smooth, the preview commits without a flash, and distant paint retains its appearance. Replaying identical input produces stable texture with no flicker.
- [ ] Preserve exact assertions for the pure and mixed unlit HEX values. Current gameplay tests sample the visible centre of dabs. Keep those checks where the crown is unshaded. If shading changes a sampled pixel, assert exact underlying colour separately and add an explicit bounded display check. Never drop colour coverage to pass a screenshot.
- [ ] Confirm one completed tap or drag adds exactly one unit irrespective of pointer samples. Cancel and lost capture restore the prior image and recipe. Undo restores the previous surface, Trash leaves transparency, Toss Half reduces visible volume while preserving ratios and mix, and Done locks the same score for identical recipes.
- [ ] Verify mouse, touch and pen paths, 320 px portrait, landscape, desktop, multiple pixel ratios and resizing mid-gesture. Check no clipped shadows, stray tiles, stale previews or quantity changes. Repeat offline.
- [ ] Run Angular tests, production build and Playwright. Attach comparison images and timing measurements to the future implementation PR. Record any unmet performance target before choosing a fallback.

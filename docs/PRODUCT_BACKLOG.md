# Acrylic product backlog

Phase 1 records the work for approval. No product changes are included. The baseline is [main at a6e5827](https://github.com/Khyatisonii/Arcylic/commit/a6e58273563c7ebc1a85a4c78d1ff1ff6d831a77). Use the stable A identifiers for dependencies and GitHub issues for live status.

## Triage

| ID | Work | Priority | Depends on | GitHub |
| --- | --- | --- | --- | --- |
| [A1](#a1) | Improve target colour diversity and naming accuracy | P2 | PR #1 review | [#2](https://github.com/Khyatisonii/Arcylic/issues/2) |
| [A2](#a2) | Replace the flat canvas with a physical acrylic mixing surface | P1 | A4 | [#3](https://github.com/Khyatisonii/Arcylic/issues/3) |
| [A3](#a3) | Implement realistic 3D acrylic paint and ASMR-style mixing | P1 | A4, A2 | [#4](https://github.com/Khyatisonii/Arcylic/issues/4) |
| [A4](#a4) | Count one unit per completed paint deposit | P0 | None | [#5](https://github.com/Khyatisonii/Arcylic/issues/5) |
| [A5](#a5) | Introduce Easy and Hard game modes | P1 | None | [#6](https://github.com/Khyatisonii/Arcylic/issues/6) |
| [A6](#a6) | Rename ColorLab to Acrylic | P2 | None | [#7](https://github.com/Khyatisonii/Arcylic/issues/7) |
| [A7](#a7) | Replace contour-heavy strokes with raised, glossy acrylic paint | P1 | A4 delivered, part of A3 | [#10](https://github.com/Khyatisonii/Arcylic/issues/10) |

P0 is the first correctness fix. P1 covers core interaction and difficulty. P2 covers validation of previously delivered work and branding. These are proposed priorities. Start with A4, then A2 and A3. A1, A5 and A6 can be reviewed independently.

## Shared constraints

- Preserve Angular 19.1.3, the existing mixing engine and CIEDE2000 scoring unless a specific approved issue requires a change.
- Players manually deposit red, yellow, blue, orange, green, purple, white and black. Targets must be reproducible from these eight paints. Appearance must never determine the recipe or score.
- File paths below start at `src/app/` unless they identify a repository root file or begin with `src/`, `public/` or `e2e/`.
- After implementation approval, follow [the repository workflow](../AGENTS.md) separately for each issue. Run the Angular tests, production build and Playwright suite, then attach evidence to its PR. Keep offline gameplay and existing history intact.

## A1

### Improve target colour diversity and naming accuracy

**Priority** P2 · **Type** enhancement

**Problem**

Near-identical challenges and misleading names can make real differences in paint hard to learn. The original report included almost-black colours labelled “Deep Yellow”.

**Current behaviour**

The old generator used similar pigment ratios and the old classifier used hue sectors. [PR #1](https://github.com/Khyatisonii/Arcylic/pull/1) already introduced six recipe families, 299 MIT-licensed names, CIELAB/CIEDE2000 matching and a recent-target buffer. It tries 48 candidates and can fall back below its distance goals. Treat the original symptoms as reports to verify.

**Expected behaviour**

Each target has an accurate name and a valid HEX produced by the eight-pigment engine. Successive challenges differ visibly across hue, undertone, lightness and chroma.

**Proposed solution**

Review generated swatch sheets and seeded distributions before changing anything. Capture failed HEX values, recipes and nearest references. Check lightness and chroma filters, fallback descriptions and licensing for any additions. Only tune confirmed gaps. Close with evidence if the existing implementation meets the criteria.

**Acceptance criteria**

- [ ] Every sampled recipe contains only allowed paints, reproduces its HEX through `GameEngine.mix` and scores 100% against itself. No reference HEX becomes a target directly.
- [ ] Check near-black `#292919`, muted neutrals, warm and cool colours, vivid colours and pastels. Dark samples never receive bright yellow or orange names.
- [ ] Report consecutive distances below ΔE00 20 and distances below 10 to the other seven recent targets. Confirm the closest repeats are avoided when a qualifying candidate exists.
- [ ] Document hue, chroma and lightness coverage and any review exceptions. Keep references separate, licensed and available offline.

**Relevant files**

`features/game/services/{target-generator.service,game-engine.service}.ts`, `shared/utils/{color,colour-references,distance}.ts`, `core/models/paint.model.ts`, `public/color-names-LICENSE.txt`

**Dependencies**

Builds on PR #1. Coordinate high white ratios of up to 128 units with A4 to assess the effort required for light tints.

**Testing requirements**

Run `target-generator.service.spec.ts` and `game-engine.service.spec.ts`. Review at least 1,000 seeded targets, including bounded fallback cases, and play consecutive rounds offline.

## A2

### Replace the flat canvas with a physical acrylic mixing surface

**Priority** P1 · **Type** enhancement

**Problem**

The rectangular canvas reads as a drawing board. It gives little indication of where physical paint should sit or mix.

**Current behaviour**

`PaintingCanvas` maps pointer positions to a rectangular canvas. The painting service replays normalized paths when it resizes.

**Expected behaviour**

Players can place distinct deposits and mix them on a shallow white artist’s palette or plate with a clear rim and a generous, usable interior.

**Proposed solution**

Compare a shallow oval plate and a rounded artist’s palette on desktop and narrow phones. Prefer the shallow white option with the largest comfortable working area. Use one boundary for drawing, hit testing and coordinate conversion. Keep rim shading outside the colour comparison area.

**Acceptance criteria**

- [ ] The rim and shadow suggest depth without tinting the white working area.
- [ ] Taps outside the mixing area deposit nothing. Crossing the edge keeps paint inside and never duplicates a deposit.
- [ ] Separate deposits stay visible and overlaps blend. The active area aligns with mouse, touch and pen input.
- [ ] Resize and rotation preserve positions and quantities. All eight paints and four controls remain accessible without horizontal scrolling.

**Relevant files**

`features/game/components/painting-canvas.ts`, `features/game/services/painting-engine.service.ts`, `app.component.{html,scss}`, `src/styles.scss`

**Dependencies**

Agree on the gesture lifecycle with A4 before integrating. Provide the surface boundary and coordinate mapping to A3.

**Testing requirements**

Test boundary points, pointer capture and resizing at multiple pixel ratios. Compare desktop and 320 px mobile screenshots. Check orientation changes during a gesture and verify the recipe before and after.

## A3

### Implement realistic 3D acrylic paint and ASMR-style mixing

**Priority** P1 · **Type** enhancement

**Problem**

Uniform widths and geometric edges reduce the impression of thick, wet acrylic paint.

**Current behaviour**

Canvas 2D draws paths, round dabs, a radial rim and translated highlight lines. Wet crossings use the running mixture. The rendered image is separate from the scored recipe.

**Expected behaviour**

Paint forms glossy, raised, irregular deposits. Blending creates smooth colour transitions, subtle reflections, contact shadows and a short settling motion.

**Proposed solution**

Compare Canvas 2D gradients and cached masks with SVG filters, CSS layers and a small WebGL experiment. Measure frame time, memory and fallback behaviour before selecting the lightest adequate approach. Derive appearance from the deposit history and engine colours. Keep shading and animation entirely in the renderer.

**Acceptance criteria**

- [ ] Deposits show depth, irregular contours and directional highlights. Overlaps transition smoothly without abrupt colour jumps.
- [ ] Playback, resize, Undo and Toss half preserve the expected appearance. Motion settles and respects reduced-motion preferences.
- [ ] Identical recipes produce identical HEX and scores across rendering paths and animation frames. No pixel sampling feeds scoring.
- [ ] Record desktop and phone performance against the existing renderer, including a long session. Justify any new dependency and retain a usable fallback.

**Relevant files**

`features/game/services/{painting-engine.service,game-engine.service}.ts`, `features/game/components/painting-canvas.ts`, `shared/utils/distance.ts`

**Dependencies**

Depends on A4 for volume semantics and A2 for surface boundaries. Keep palette button styling separate from paint on the plate.

**Testing requirements**

Compare fixed recipes and snapshots at deposit, overlap and rest. Profile 50 deposits, repeated undo, resize and reduced motion. Assert scores and ingredient quantities before and after each visual replay.

## A4

### Count one unit per completed paint deposit

**Priority** P0 · **Type** bug

**Problem**

Long gestures add more pigment than taps. Players cannot reliably reproduce a counted recipe by making a fixed number of gestures.

**Current behaviour**

`begin` starts at one unit and `extend` adds swept area based on travel and diameter. The preview updates while moving. `finish` stores a stroke and `replay` applies its remaining fraction. Movement affects quantity even though raw event count is not the direct formula.

**Expected behaviour**

One intentional completed deposit adds exactly one unit of the selected pigment. Movement shapes its appearance. Only completed deposits change committed totals.

**Proposed solution**

Separate the in-progress path from committed deposits. Capture the pigment at gesture start. Commit once on valid completion, handle cancellation and lost capture explicitly, and keep remaining quantity per deposit. Derive badges, recipe and visible volume from the same history.

**Acceptance criteria**

- [ ] Selection, hover and movement alone add zero units. Three completed red gestures display ×1, ×2 and ×3 regardless of length, speed or sample count.
- [ ] A cancelled gesture adds nothing. Duplicate completion events and secondary pointers cannot double-count.
- [ ] Undo removes the latest deposit’s remaining amount. Trash clears all quantities and visuals.
- [ ] Red ×2 and blue ×1 become red ×1 and blue ×0.5 after Toss half. Colour and proportions are unchanged. A new red deposit adds exactly one.
- [ ] Visual volume, badge values and submitted composition agree after repeat halving, undo, resize and replay.

**Relevant files**

`features/game/services/painting-engine.service.ts`, `features/game/components/{painting-canvas,paint-palette}.ts`, `core/services/game-state.service.ts`, `gameplay.spec.ts`, `e2e/game.spec.ts`, `README.md`

**Dependencies**

First gameplay change. A2 and A3 use this contract. Review A1 recipes that currently rely on long strokes for large quantities.

**Testing requirements**

Replace the existing distance-based expectations with tap, short drag and long drag equivalence. Test mouse, pen, touch, repeated release, pointer cancellation, mid-gesture resize, fractional undo and empty submission. Retain scoring regression tests.

## A5

### Introduce Easy and Hard game modes

**Priority** P1 · **Type** enhancement

**Problem**

Players cannot choose whether the target HEX is available as a matching aid.

**Current behaviour**

The game generates a target immediately and shows its colour, name and HEX. Version 1 history records have no difficulty field.

**Expected behaviour**

Choose a mode before play. Easy shows the target swatch, name and HEX. Hard shows only its swatch and name during play. Both use standard scoring and identical paints and controls.

**Proposed solution**

Add a typed difficulty choice to round state, show it during play and snapshot it on submission. Gate target HEX in the active challenge, including accessible labels and tooltips. Preserve existing result details after submission. Read historical entries without inventing a mode or losing history.

**Acceptance criteria**

- [ ] A mode choice precedes play and the selected difficulty is visible throughout the round.
- [ ] Easy displays the target HEX. Hard omits the target HEX during play, including accessible descriptions. The colour and name stay visible.
- [ ] Both modes produce the same score for the same recipe and target. No timers, multipliers, additional paints or other gameplay changes.
- [ ] Every new saved, recent and best result retains its mode after reload. Existing records remain readable and statistics do not reset or double-count.

**Relevant files**

`app.component.{ts,html,scss}`, `core/models/{game,score}.model.ts`, `core/services/{game-state,storage}.service.ts`, `features/swatch-book/swatch-book.ts`, `features/statistics/statistics.ts`

**Dependencies**

Independent of rendering. Coordinate storage compatibility with A6 and update the common browser test setup for the new start screen.

**Testing requirements**

Test mode selection, active visibility, submission and next round for both modes. Verify scoring parity, reload, legacy records and corrupted storage. Check narrow layouts and keyboard navigation.

## A6

### Rename ColorLab to Acrylic

**Priority** P2 · **Type** enhancement

**Problem**

The product is now Acrylic. Inconsistent naming makes the game harder to identify across entry points.

**Current behaviour**

The header, browser title and README still say ColorLab. Internal project, build, cache and storage identifiers also use the old name.

**Expected behaviour**

Players and contributors see Acrylic consistently. Existing progress, build paths, deployment URLs and offline updates remain functional.

**Proposed solution**

Inventory visible text, browser metadata, navigation, help, accessibility labels and project documentation. Review package and Angular metadata individually. Retain internal identifiers where changing them creates migration risk. Document any retained names. Repository renaming is outside this item.

**Acceptance criteria**

- [ ] Header, tab title, navigation, dialogs and README consistently identify Acrylic.
- [ ] Review search results for ColorLab in every casing and record intentional internal exceptions.
- [ ] Saved swatches, statistics and target records survive the upgrade. The production build, service worker and documented deployment paths remain valid.

**Relevant files**

`src/index.html`, `app.component.{html,ts,spec.ts}`, `README.md`, `package.json`, `angular.json`, `ngsw-config.json`, `core/services/storage.service.ts`, `e2e/serve.mjs`

**Dependencies**

Can proceed independently. Coordinate with A5 on legacy history. Do not silently rename `colorlab.v1` or the build output directory.

**Testing requirements**

Check title and header in desktop and mobile browsers, inspect accessible labels, build and serve the production output, and reload offline with previously saved history.

## A7

### Replace contour-heavy strokes with raised, glossy acrylic paint

**Priority** P1 · **Type** enhancement

**Problem**

Overlapping strokes look like flat ribbons with fine parallel tracks. Reproduce by drawing a purple figure-eight and repeating it in blue about 32 CSS pixels lower.

**Current behaviour**

The renderer draws six offset edge strands and six translated highlight or shadow paths for every drag. Taps use a separate rim and arc. Neither derives lighting from the thickness of the combined paint.

**Expected behaviour**

Rounded, irregular deposits share consistent lighting. Contact regions transition smoothly between pure pigment and the engine-provided mix. Texture remains subtle at macro scale.

**Proposed solution**

Review the [technical proposal](ACRYLIC_RENDERING_PROPOSAL.md) before implementation. Evaluate a cached Canvas 2D height map with soft contact shadows and slope-based highlights. Keep the pigment model independent of shading.

**Acceptance criteria**

- [ ] Dabs, looping drags and crossings look dimensional without dominant contour lines, beads or seams.
- [ ] Smooth gradients stay local to overlaps. Lighting and stable texture never change the underlying recipe, quantity, HEX or score.
- [ ] Preserve one unit per completed gesture, cancellation, Undo, Trash, Toss Half, Done and resize replay.
- [ ] Supply before-and-after captures and mobile timing measurements. Retain offline support and justify any dependency.

**Relevant files**

`src/app/features/game/services/painting-engine.service.ts`, `src/app/features/game/components/painting-canvas.ts`, `src/app/gameplay.spec.ts`, `e2e/game.spec.ts`.

**Dependencies**

Scoped part of #4 covering static shading. Keep motion and settling in #4 and plate geometry in #3. Preserve #5, merged in PR #9. Implementation awaits proposal approval.

**Testing requirements**

Compare deterministic scenes on desktop and mobile. Test unlit colours separately from highlights, interrupted gestures, replay, scoring parity and 50-deposit performance. Run Angular tests, production build and Playwright.

# Target colour validation · Issue #2

Baseline e6225c9. Run `node e2e/target-audit.mjs` after `npm ci` with Chrome installed. The script bundles the actual Angular services with the installed build tooling, without modifying the application. It uses seed 87 and the same 32-bit generator as the existing unit test. [Raw counts, fallback recipes, nearest references and forced run](results.json).

![First twelve rounds and selected groups of named colours](swatches.png)

## Findings

All 5,000 generated recipes used positive integer units of the eight allowed paints. Each reproduced its six-digit HEX via GameEngine.mix and scored 100% against itself. There were 3,834 distinct HEX values and 209 labels. The generator computes the target from the recipe before naming it.

| Measure | Intervals in ascending order | Counts |
| --- | --- | --- |
| Lab lightness | below 30 / 30–50 / 50–65 / 65–80 / 80+ | 553 / 1,663 / 957 / 932 / 895 |
| Lab chroma | below 10 / 10–30 / 30–55 / 55+ | 231 / 1,634 / 1,856 / 1,279 |
| Lab hue | six 60° sectors starting at 0° | 1,056 / 1,064 / 1,109 / 264 / 642 / 634 |

Intervals include the lower endpoint. Hue excludes 231 low-chroma samples. The 180–240° sector is less common. Equal frequencies are not required, and this sample does not establish how much of each sector the palette can reach.

## Repetition

- Consecutive pairs below ΔE00 20 numbered 0 of 4,999. Minimum 20.017.
- Pairs two through eight rounds apart below ΔE00 10 numbered 0 of 34,965. Minimum 10.004.
- The audit intercepted candidate mixes and checked that the chosen HEX maximized the minimum distance divided by its corresponding threshold among evaluated candidates. At most seven attempts were needed in the seeded run.
- With a deliberately constant random source of zero, five of twelve rounds exhausted the 48-attempt limit. No qualifying candidate was evaluated in those five rounds. Tied candidates can repeat, including #E63D32. This is a bounded search, with no guarantee of uniqueness across all possible random sources.

## Naming and playability

The sheet shows the first twelve rounds followed by selected examples by category. The fixed #292919 probe returned Graphite. No sample below L* 30 received a yellow, orange, gold, lemon or saffron label. Visual review covered muted, warm, cool, vivid and pale examples. Names are approximations. For example, Graphite can cover an olive undertone. The 127 descriptive results used eight labels. The JSON gives one example per label and the nearest unfiltered reference. Lightness and chroma filters can exclude a close reference. All 299 local references retain the [MIT licence](../../public/color-names-LICENSE.txt). No dataset changes.

487 recipes used more than 64 white units, up to 128. Literal recreation can be tedious at one deposit per unit. For a 1:128 tint, one coloured deposit followed by seven Toss Half actions and one white deposit gives the same ratio in nine actions. This shortcut does not apply unchanged to every ratio.

## Conclusion

**The distance thresholds are best-effort targets.** The generator aims for ΔE00 of at least 20 from the previous target and at least 10 from each of the other seven recent targets. All comparisons met those thresholds in one deterministic sequence of 5,000 rounds using seed 87. This run gives no estimate of the violation rate across independent random sequences.

If none of 48 candidates meets both thresholds, the generator returns the candidate with the best relative separation among those evaluated. It can fall below a threshold or repeat a previous target exactly. With randomness fixed at zero, five of twelve rounds exhausted the search and the sequence included consecutive repeats of #E63D32.

The audit supports leaving the algorithm unchanged. It establishes neither guaranteed separation nor exhaustive naming accuracy.

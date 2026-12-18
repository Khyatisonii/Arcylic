# Acrylic

How close can you get to a target colour with just eight paints? Acrylic
is a browser game built with Angular 19, TypeScript, SCSS and HTML Canvas.
Every target comes from a recipe you can recreate with the palette.
Play with a mouse, stylus or touchscreen. No account or backend is required.

## How to play

Choose **Easy** to see the target HEX or **Hard** to match the swatch and name by eye.
Both use the same paints and scoring. Both reveal the target HEX after submission.
**Next round** keeps your mode. **Change mode** returns to the chooser after scoring.
During an unsubmitted round, the browser may warn before you refresh or leave. Leaving discards
unfinished paint. Refreshing returns to the chooser and keeps submitted history in this browser.
Older results have no mode label. See [round and storage details](docs/DIFFICULTY.md).

1. Check the target swatch, then choose red, yellow, blue, orange, green, purple, white or black.
2. Tap for one brushful or drag for a longer stroke. Selecting a paint alone adds nothing.
3. Compare **Your Mix** with the target. All paint on the canvas contributes to the score.
4. Press **Done** to see your percentage match. Save the result to **Swatch Book** or start the next round.

| Control | Effect |
| --- | --- |
| Undo | Remove the most recent stroke. |
| Trash | Clear all paint and keep the current target. |
| Toss half | Keep the colour but halve every quantity so the next stroke has more influence. |

Search saved swatches by name or either HEX value, sort by date or score,
and remove entries you no longer want. **Statistics** shows your best result,
average match, total rounds, saved swatch count and ten most recent scores.

## Run locally

Tested with Node 22.13 and npm 10.9.2. Install Google Chrome for Karma and
Playwright. On macOS or Linux use npm in place of npm.cmd.

```powershell
git clone https://github.com/Khyatisonii/Arcylic.git
cd Arcylic
npm.cmd ci
npm.cmd start
```

Open [localhost:4200](http://localhost:4200). The development server reloads after edits.

## Test and build

Run these commands in a second terminal from the project root.

```powershell
npm.cmd test -- --watch=false --browsers=ChromeHeadless --progress=false
npm.cmd run build
npm.cmd run e2e
```

Playwright starts a temporary loopback server on port 4173 for the compiled
production files. Build first and rebuild after changing application code.

## Deploy to static hosting

1. From the project root run `npm.cmd ci`.
2. For a domain root run `npm.cmd run build -- --configuration production --base-href /`.
   For a GitHub Pages project URL ending in `/Arcylic/`, use `npm.cmd run build -- --configuration production --base-href /Arcylic/`.
3. Publish the **contents** of `dist/colorlab/browser/` at the matching path.
   Serve index.html as the default document via HTTPS, with JavaScript and CSS
   MIME types enabled. For a managed host, set that directory as the publish
   directory and use the build command above. No server-side runtime is needed.
4. Open the deployed URL, finish a round, save it, reload and check Swatch Book.
   Revalidate index.html on updates. Hashed bundles can be cached long term.

### Compatibility with earlier releases

Keep the same origin and base path when upgrading. Acrylic retains the internal
`colorlab` package, Angular project and service-worker asset group names so
build targets, deployment scripts and cached updates continue to work.
The production directory and browser history key also keep their original names.
The repository URL remains unchanged.

## Data and privacy

Submitted rounds update a versioned localStorage record under colorlab.v1 once.
Target best is keyed by HEX. The personal record is across all targets.
Removing a saved swatch leaves the statistics intact. Data stays in the current
browser profile and origin. Clearing site data removes it. Reloading starts a
fresh canvas. Missing or invalid history starts empty, and write failures show
a warning and keep changes in memory. There is no cross-device sync.

## Painting

Each completed tap or drag deposits one unit of the selected pigment.
Movement shapes the preview. Release commits it once. Cancellation or lost
pointer capture before release discards it. To add another unit, start a new
gesture. Coordinates are normalized for replay after resizing.
The score uses all pigments, including separate strokes. New crossings show
the running mixture and untouched paper receives the selected paint.

Toss half scales all existing quantities by 0.5 and stroke widths by √0.5.
Undo removes the last stroke and preserves reductions on earlier strokes.
Trash resets the board. The palette rounds quantities for display only.

## Mixing and scoring

### Why the original targets repeated

The original generator sampled two, three or four distinct paints uniformly
and gave each one to four units. That limited the strongest ratio to 4:1.
Black appeared in 3/8 of recipes on average. Its high absorption in all three
bands, along with the absorption of complementary pigments, compressed many
different recipes into similar dark colours. The game only rejected an exact
repeat of the preceding HEX. The old naming rule used 12 hue sectors and a
channel spread cutoff of 12, so even #292919 could be called Deep Yellow.
The issue came from sampling and labelling, not a scoring error.

### Target generation and names

Six recipe families cover strong colours, pure and mixed tints, shades,
three-colour mixtures and pairs. The generator mixes each candidate with
the same engine used for player strokes. It aims for CIEDE2000 distances of
at least 20 from the last target and 10 from the other seven recent targets.
After 48 attempts it takes the best available candidate. Recent target memory
lasts for the current page session.

The nearest of 299 locally bundled references supplies the name when its
distance is below 10 and it passes lightness and chroma checks. Otherwise
the game describes the Lab lightness, chroma and hue. References label the
result only. They never supply playable colours or target HEX values.

The [reference list](src/app/shared/utils/colour-references.ts) is curated
from David Aerne's [color-names dataset](https://github.com/meodai/color-names/tree/df3096f579d6b6affb012958d56b9726c7577998)
under the [MIT licence](public/color-names-LICENSE.txt). The licence ships with
the production build. After a first online visit over HTTPS or localhost,
allow the production service worker to finish caching before going offline.
The development server does not enable offline caching.

### Pigment model
Quantities are relative. For each sRGB channel use its encoded value divided by 255
as effective reflectance R. The fixed palette avoids zero reflectance.
With equal scattering, average the Kubelka–Munk ratios (1-R)^2/(2R) by quantity.
For mean ratio k, recover R as 1/(1+k+sqrt(k^2+2k)) and round to a byte.
This three-band approximation favours absorption over additive light mixing.
It is not calibrated to real pigments. Names use hue sectors and lightness.

Both recipes use the same engine. Convert the resulting hex colours from sRGB
to CIELAB under D65 and compute CIEDE2000 distance d with unit weights.
Score = 100 × exp(-d/40). The scale of 40 controls difficulty.
Identical colours score 100 and empty mixtures score zero.

## Beta feedback

Open Feedback from the header or round result. Name (80 characters) and
feedback (2,000 characters) are required. Sending shares these with Web3Forms
and the developer inbox. No tester email is requested. Drafts stay in memory
and are cleared on success or reload. Playing offline still works, but sending
requires a connection. Check the response before retrying a timeout, since
the service may already have accepted the message.

Configure the destination in Web3Forms. To change forms, replace
`feedbackAccessKey` in `src/app/feedback.config.ts` with the public Web3Forms
access key and rebuild. The identifier is visible in the browser bundle.
Never put private credentials here. No server or deployment changes are needed.

The hidden [botcheck checkbox](https://docs.web3forms.com/getting-started/customizations/spam-protection/spam-protection)
blocks checked submissions locally and is omitted when unchecked. Web3Forms
marks this honeypot deprecated. It provides limited protection for the private
beta. Reassess CAPTCHA if automated spam becomes a problem.

Automated tests mock submissions. For an authorized live check, send one
clearly labelled test and verify receipt of **New Acrylic Beta Feedback**
in the configured inbox. An API acceptance alone cannot confirm delivery.
On 2026-12-18 the project owner confirmed live delivery independently.
The local automated-browser live check encountered a network error and
separate preflight checks returned HTTP 403.

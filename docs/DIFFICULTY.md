# Difficulty and round history · #6

## Round lifecycle

1. Previously GameState generated a target on construction. Startup now loads history and presents the mode picker, with no target or canvas.
2. Choosing Easy or Hard creates one pair of difficulty and generated target. The generator is unchanged.
3. The board starts empty with Yellow selected. Repeated selection requests are ignored. Hard omits the target code from the template. The swatch must still be rendered, so browser inspection can reveal its RGB value.
4. Done requires a completed deposit. The board locks and the existing engine scores the recipe against the active target. Difficulty is never passed into scoring.
5. GameState retains the engine score for display. StorageService.record creates the submitted Round snapshot with the selected difficulty, both colours, name, percentage, timestamp and ID.
6. One write increments count and sum, prepends the snapshot to the last ten results and replaces the overall best only on improvement. The per-target lookup remains a numeric maximum shared by both modes.
7. Save copies that same snapshot into saved results once per ID. Removal changes only the saved list. Next round generates another target in the same mode. Change mode clears the finished board and returns to selection without generating a target.
8. Reload starts at selection. StorageService.read parses colorlab.v1, validates the history and restores best, recent and saved records directly. The statistics and book views read these snapshots without reconstructing them from current settings.

## Compatibility

StorageService.write serializes the whole version 1 object on record, save and remove. No key or version change is needed. Missing or unrecognized difficulty stays unknown and has no label. A malformed core history falls back to empty in-memory history with a warning. Storage failures retain session progress in memory. Active paint is not persisted.

## Leaving a round

Selecting a mode creates a target and registers a native beforeunload handler. It stays active on an empty board, including after Trash, cancellation or undoing the last deposit. Submission and teardown remove the handler. Next round protects the new target immediately. Change mode leaves the chooser unguarded.

The browser controls the prompt and requires prior interaction. Some browsers, especially on mobile, may skip the event when closing or killing a tab. Choosing to leave still discards unfinished paint. There is no session recovery or write to history before submission.

## Keyboard and dialog focus

Tab and Shift+Tab move between mode buttons. Enter or Space selects a mode. The result dialog opens with the score heading focused and exposes the mode and percentage as its description. Change mode restores focus to the previous choice without starting a new round. Hard omits the target code until submission.

Browser focus and accessibility-tree assertions cover programmatic labels and descriptions. Manual screen-reader verification remains outstanding.

## Review

[Start screen](screenshots/modes/start.png) · [Easy](screenshots/modes/Easy.png) · [Hard](screenshots/modes/Hard.png) · [320px Hard](screenshots/modes/mobile.png)

The Angular parity test fixes both target and recipe. Playwright checks the active markup and accessibility tree against the target HEX revealed at submission. Its mobile checks use Chrome viewports, not physical hardware.

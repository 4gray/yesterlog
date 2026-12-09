# Dead CSS cleanup

## Goal
Delete CSS rules for markup that no longer exists (old Today composer and entry list, old Reports comparison block, old week meters, stray one-offs), found by the UI audit.

## Method
- Collect every class used in a selector across `src/styles.css` and `src/styles/*.css`.
- A class counts as used if it appears as a whole token in any `.ts/.tsx/.mjs/.js/.html` under `src`, `electron`, `shared`, `e2e`, `scripts` or `index.html`, or starts with a prefix the code builds dynamically (`is-${…}`, `status-${…}`, `cal-block--${…}`, `"foo-" + x`, …). Prefix matches are kept even if possibly dead (conservative).
- Remove rules whose every selector uses a dead class; from selector lists, drop only the dead selectors. Section comments of surviving rules are kept.

## Result
- 57 dead classes, ~564 lines removed across 10 files (today, reports, week, modal, responsive, rings, review, settings, shell, recap-workspace).
- Re-running the finder reports 0 dead classes.

## Verification
- `npm run test` (1097), `npm run build`, `npm run e2e:renderer` (15/15) pass.
- Rendered Today, Week and Reports in the demo: unchanged, no console errors.

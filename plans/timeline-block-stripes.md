# Timeline blocks without edge stripes

**Goal:** remove the coloured bar on the left of timeline blocks. Inside a rounded card it bent into a bracket and read as generated UI.

**Decisions**
- No stripe in Today, Week Timeline or the Log time day map.
- The kind stays visible as a soft fill: meetings purple, incidents amber. Jira entries are plain cards.
- Suggestions and pending recurring events keep their dashed outline.

**Out of scope:** the bar beside sessions in Review, quote bars in rendered text.

**Status:** done. Verified in light and dark (Week, Today, Log time), unit tests, renderer E2E, build.

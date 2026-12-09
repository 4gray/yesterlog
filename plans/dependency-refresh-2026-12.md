# Dependency refresh (2026-12)

## Goal
Move Electron and React to the latest stable majors and bring the rest of the
dependency tree up to date in one PR, so later work starts from current tooling.

## Scope (from `npm outdated`, 2026-12-09)
- Runtime: electron 42 → 45, react/react-dom 18 → 19 (+ @types/react 19),
  lexical 0.49 → 0.54, lucide-react 0.468 → 1.x, electron-updater patch.
- Tooling: typescript 5.9 → 7, vitest 4 → 5, jsdom 29 → 31, vite 8.4,
  @vitejs/plugin-react 6.3, @rolldown/plugin-babel 0.3, concurrently 10,
  wait-on 9, playwright 1.65, electron-builder 26.18, sharp/png-to-ico/fake-indexeddb patches.
- @types/node stays on the Node 22 line to match CI `NODE_VERSION`.

## Decisions
- One PR, majors included. If a major turns out to need a large migration,
  pin it back and note it here rather than block the PR.

## Code changes needed
- React 19 types: `useRef<T>()` now needs an initial value -> `useRef<T | undefined>(undefined)`;
  global `JSX` namespace is gone -> heading tags typed as `"h1" | ... | "h6"`.
- TypeScript 7 removed `moduleResolution: node10` -> `tsconfig.electron.json` uses `module`/`moduleResolution: Node16`
  (still CommonJS output, no `"type": "module"`).
- Renderer E2E: selectors updated for the flat settings rail (#52, "Data"/"Jira") and the shared
  Reports header (#54, PR analytics title is no longer an `<h1>`). Both were already failing on `main`.

## npm audit follow-up (separate PR)
- `npm audit` was left with 1 high (`tar` <=8.0.1) + moderates in electron-builder's build-time tree.
  `npm audit fix --force` only offered a downgrade to electron-builder 25, so it is fixed with `overrides`:
  `@electron/asar` ^4.3.4, `@electron/universal` ^3.0.6, `tar` ^8.1.6,
  `app-builder-lib > minimatch` ^11, `temp > rimraf` ^6. Result: 0 vulnerabilities.
- app-builder-lib 26 already loads asar/universal via native `import()` and only uses
  `createPackageFromStreams`, `statFile`, `makeUniversalApp`, all present in the new majors.
  Verified with an unsigned `electron-builder --mac dir` package that launches cleanly.
- Trade-off: `temp` (only loaded by the Squirrel.Windows target) calls rimraf's old callback API, which
  rimraf 6 no longer provides. Yesterlog builds NSIS + zip on Windows, never Squirrel; if Squirrel is ever
  added, drop the `temp` override.
- Remove the overrides once electron-builder ships these versions itself.
- Vite warns that `vite.config.ts` is ESM loaded as CJS (future native config loader). Harmless today.

## Status
- [x] Upgrade packages
- [x] Fix type / runtime breakages
- [x] `npm run test` (1090), `npm run e2e:renderer` (15/15), `npm run build`, `check:brand`, `npm audit`
- [x] Renderer preview (demo week/notes, no console errors) + built Electron 45 smoke launch
- [ ] PR + CI green

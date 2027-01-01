---
name: Yesterlog
description: A quiet desktop ledger for logging Jira time against the week.
colors:
  ink-sepia: "#191816"
  sidebar-sepia: "#131210"
  raised-sepia: "#201e1b"
  card-sepia: "#262320"
  active-sepia: "#2a2723"
  hover-sepia: "#211f1c"
  rule-line: "#2c2a26"
  rule-soft: "#201e1b"
  border-warm: "#3a3731"
  border-strong: "#45423b"
  text-paper: "#e9e7e3"
  text-bright: "#f5f3f0"
  text-strong: "#cfccc6"
  text-muted: "#9d9b95"
  text-dim: "#75726c"
  text-dim-2: "#67645e"
  text-faint: "#54514b"
  signal-blue: "#4f7cff"
  signal-blue-soft: "#8fb0ff"
  logged-green: "#3ecf8e"
  pending-amber: "#e0a44a"
  pending-amber-soft: "#edc488"
  danger-red: "#e05d5d"
  danger-red-soft: "#ff8b84"
  danger-red-strong: "#d65a52"
  meeting-purple: "#bda6f5"
  jira-teal: "#6bd0c2"
  fire-coral: "#e8917e"
  ai-violet: "#9c8cff"
  on-accent: "#ffffff"
  ticket-1: "#5b8cff"
  ticket-2: "#3bb7a8"
  ticket-3: "#9d7bf0"
  ticket-4: "#e0a44a"
  ticket-5: "#3ecf8e"
  ticket-6: "#e87f9b"
  paper-bg: "#f2f0ed"
  paper-sidebar: "#eae7e2"
  paper-raised: "#ffffff"
  paper-border: "#d7d3cc"
  paper-text: "#211f1b"
  paper-muted: "#625d55"
typography:
  hero-figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, system-ui, sans-serif"
    fontSize: "60px"
    fontWeight: 800
    lineHeight: 0.82
    letterSpacing: "-0.05em"
  page-figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  section-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Display, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    letterSpacing: "-0.01em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, system-ui, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  eyebrow:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, monospace"
    fontSize: "11.5px"
    fontWeight: 400
    letterSpacing: "0.2em"
  data-mono:
    fontFamily: "ui-monospace, SF Mono, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  2xl: "20px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
components:
  button-primary:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "38px"
  button-primary-lg:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.lg}"
    padding: "0 22px"
    height: "48px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.hover-sepia}"
    textColor: "{colors.text-bright}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "38px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.sm}"
    size: "28px"
  input:
    backgroundColor: "{colors.rule-soft}"
    textColor: "{colors.text-paper}"
    rounded: "{rounded.md}"
    padding: "0 13px"
    height: "42px"
  segmented-track:
    backgroundColor: "{colors.sidebar-sepia}"
    rounded: "{rounded.md}"
    padding: "2px"
  segmented-option-active:
    backgroundColor: "{colors.active-sepia}"
    textColor: "{colors.text-paper}"
    rounded: "{rounded.sm}"
    height: "28px"
  nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.md}"
    padding: "9px 11px"
  nav-item-active:
    backgroundColor: "{colors.active-sepia}"
    textColor: "{colors.text-bright}"
  menu:
    backgroundColor: "{colors.card-sepia}"
    rounded: "{rounded.md}"
    padding: "6px"
  modal:
    backgroundColor: "{colors.raised-sepia}"
    rounded: "{rounded.xl}"
    width: "680px"
---

# Design System: Yesterlog

## Overview

**Creative North Star: "The Warm Ledger"**

Yesterlog is a timesheet you keep at the end of the day, not a dashboard you watch. The interface reads like a well-kept ledger: warm sepia paper in the dark theme, warm off-white paper in the light one, ruled with hairlines rather than boxed into cards. The numbers are the protagonists: each calendar view leads with one big heavy figure (hours logged against the target), and everything else steps back into muted text, mono metadata and thin rules.

Density is that of a native macOS tool: 13px interface text, 38px controls, a 218px sidebar, system fonts throughout. Color is functional and scarce. Neutrals carry the page; a single signal blue marks the primary action, focus and selection; a small set of meaning-bearing accents (green logged, amber pending, teal Jira, purple meetings, coral firefighting) and six ticket colors identify work. A dedicated violet belongs only to the optional AI layer.

The two native themes, Yesterlog Dark and Yesterlog Light, share one token set in `src/styles/base.css`. The light theme is a perceptual counterpart, not an inversion: it overrides surfaces, text and the readable "-text/-soft" accent variants, while solid fills (blue, green, amber, the danger fill) hold across themes. The documented values below are the native themes.

Sixteen more palette themes (Catppuccin, Dracula, Nord, Gruvbox, Tokyo Night, Solarized, Rosé Pine, One Dark, GitHub, Kanagawa, Everforest; from Ghostty's bundled collection) live in `src/domain/themes.ts`. Each declares only 13 base colors; `deriveThemeTokens` expands them into the same token set, so components never know which theme is on. Readable variants are pushed toward the text color until they reach 4.5:1 on the canvas, and a test checks that for every palette.

**Key Characteristics:**
- Warm sepia neutrals (never cool grey) in both themes.
- One hero figure per calendar view; secondary views use a smaller page figure.
- Hairline rules and tonal surfaces over cards and shadows.
- Mono uppercase eyebrows and mono data (ticket keys, durations, deltas).
- Signal blue is the only general-purpose accent; other hues always mean something.

## Colors

A warm, low-chroma neutral ladder with a handful of accents that each carry one meaning.

### Primary
- **Signal Blue** (`signal-blue`): the primary button fill, keyboard focus outline, active tab underline, selected segment tint, highlighted menu item and text-field focus. It is the "act here" color. Its soft variant (`signal-blue-soft`) is the readable-on-surface form, used for ticket keys and links.

### Secondary (meaning-bearing accents)
- **Logged Green** (`logged-green`): time that is in Jira; met targets and completed progress.
- **Pending Amber** (`pending-amber`): time logged locally but not yet in Jira, warnings, and the diagonal "not yet in Jira" hatch. `pending-amber-soft` is its text form.
- **Jira Teal** (`jira-teal`): Jira tickets in the activity rings.
- **Meeting Purple** (`meeting-purple`): meetings in the activity rings and the purple button tone. On a solid purple fill text uses `--on-purple` (dark in the dark theme, white in light).
- **Fire Coral** (`fire-coral`): firefighting time in the activity rings.
- **Danger Red** (`danger-red`, `danger-red-soft` text, `danger-red-strong` fill): destructive actions and errors only.
- **Owed** (`--owed`, currently an alias of `danger-red-soft`): hours still missing against a target, e.g. "2.1h left" in the week toolbar.
- **On-fill text** (`--on-accent`, `--on-purple`, `--on-amber`, `--on-teal`, `--on-green`): text and icons placed on a solid accent fill (buttons, checked boxes, chips). Never hard-code a dark or white color on a fill; palette themes pick the readable one per fill.

### Tertiary
- **AI Violet** (`ai-violet`): reserved for optional AI affordances (Day Reconstruction drafts, AI settings, the `ai` button tone). Nothing else uses it.
- **Ticket palette** (`ticket-1` … `ticket-6`): solid segment fills that identify individual tickets in bars and timelines. Each has a `--ticket-N-text` readable variant for labels on surfaces, redefined per theme.

### Neutral
- **Ink Sepia** (`ink-sepia`): the main canvas. **Sidebar Sepia** (`sidebar-sepia`) is the sidebar and sunken tracks; **Raised / Card / Active / Hover Sepia** step the surface up for modals, menus, selected rows and hover.
- **Rule Line** (`rule-line`) for section dividers and header borders; **Rule Soft** (`rule-soft`) for input fills and switch tracks; **Border Warm** / **Border Strong** for control outlines and their hover.
- Text ladder, brightest to faintest: `text-bright` (figures, active nav, headings) → `text-paper` (body) → `text-strong` (labels, secondary buttons) → `text-muted` (captions, idle nav) → `text-dim` / `text-dim-2` (hints, units, eyebrows) → `text-faint` (placeholders, empty-state icons).
- Light theme: `paper-bg`, `paper-sidebar`, `paper-raised`, `paper-border`, `paper-text`, `paper-muted` are the counterparts; the full override lives in `:root.theme-light`.

### Named Rules
**The One Signal Rule.** Signal blue is the only accent that means "act or focus here". Every other hue is a data meaning; never use green, amber or purple as decoration.

**The Violet Fence Rule.** `--ai` appears only on optional AI features. If the AI layer is off, no violet is on screen.

**The Warm Neutral Rule.** The native themes' neutrals are warm sepia (dark) or warm paper (light). Don't introduce cool greys or pure black/white surfaces into them; palette themes bring their own neutrals through the token set.

## Typography

**Display Font:** Archivo Variable (bundled; falls back to SF Pro Display, `system-ui`)
**Body Font:** Archivo Variable (bundled; falls back to SF Pro Text, `system-ui`)
**Label/Mono Font:** SF Mono (with `ui-monospace`, Menlo)

**Character:** One family in two widths. Archivo at normal width carries interface text; the same face condensed (`font-stretch: 75%`, tabular numerals) carries the figures in the compact toolbar, so numbers read like a timetable. Mono stays the ledger voice for ticket keys and machine values.

### Hierarchy
- **Hero figure** (800, -0.05em, tight 0.82–0.9 line-height; sized by the header scale `--figure-hero` 60px, `--figure-standard` 48px, `--figure-compact` 40px): the hours figure at the top of calendar views. Its unit ("h") drops to 700 weight in `text-dim-2`.
- **Page figure** (800, 30px, 1.05, -0.03em): the one figure line in `PageHeader` on secondary views (Reports, Review, Reconstruct, Tickets).
- **Section title** (Display 700, 15px, -0.01em): panel headings inside Settings and views.
- **Body** (400, 13–14px, 1.45): interface text, captions (`text-muted`), notes. Inputs use 14px.
- **Label** (500, 13px, sentence case): field captions, nav labels (13.5px), button text (600, 13px; 12px small, 15px large).
- **Eyebrow** (mono 400, 11.5px, 0.2em tracking, uppercase, `text-dim-2`): the section marker above every page header ("WEEK 25 · JUN 16 – 22", "REVIEW · BITBUCKET").
- **Data mono** (mono 400, 10.5–12px): ticket keys, durations, deltas, tooltips, menu shortcut hints.

### Named Rules
**The One Figure Rule.** Each page header has exactly one big number. Supporting stats go into the caption or details row, not into a second figure.

**The Mono Is Data Rule.** Mono is for ticket keys, code and keyboard hints only. Times, durations and captions are sans with tabular figures, in sentence case, at least 11.5px.

## Layout

A fixed 196px sidebar (`sidebar-sepia`, hairline right border, collapsing to an 84px icon rail as wide as the macOS window buttons) beside a single scrolling main view. The week view opens with the compact toolbar (see Components); the other views still use the taller headers described here until they are migrated. Each view opens with a header padded by `--header-pad-x` (48px, tightening to 28px under ~1200px on dense views) and separated from content by a `rule-line` border; header controls sit right-aligned and wrap under the figure when space runs out.

Spacing follows the 4px-based scale `--space-1…8` (4, 8, 12, 16, 24, 32, 48, 64). New and edited rules use it; older literal values are not rewritten retroactively. Settings panels stack with 18px gaps and are separated by a 28px top pad plus a hairline.

Responsive behavior is width-driven for a resizable desktop window: the most used breakpoints are 1260, 1200, 1100, 860, 720 and 620px, with a mobile pass at 430px for the browser preview. The rule is no horizontal document overflow at any width: headers wrap, secondary columns (rings, totals) drop out before content clips.

## Elevation & Depth

Flat by default. Depth comes from tonal steps (canvas → raised → card → active) and hairline rules; shadows are reserved for things that float above the page.

### Shadow Vocabulary
- **Card** (`--shadow-card`: `0 6px 16px rgba(0,0,0,0.28)`): tooltips and small floating chips.
- **Raised** (`--shadow-raised`: `0 12px 30px rgba(0,0,0,0.32)`): popovers and dropdown panels.
- **Modal** (`--shadow-modal`: `0 24px 64px rgba(0,0,0,0.55)`): dialogs and menus.

### Named Rules
**The Flat-At-Rest Rule.** Content in the page never has a shadow. If it needs separation, use a rule line or one tonal step.

## Shapes

Text buttons are pills and icon buttons are round; everything else is gently rounded. Radii come only from the scale: `xs` 4px (chips, micro elements), `sm` 6px (icon buttons, segments, menu items), `md` 8px (buttons, inputs, nav items, menus), `lg` 10px (large buttons, framed empty states), `xl` 14px (modals), `2xl` 20px (large sheets), `pill` for switches. 2–3px micro-bars stay literal. Borders are 1px; a dashed border means an empty slot, or time that is proposed and not logged.

The diagonal hatch (`--local-hatch`, amber stripes at 115°) is the one recurring pattern. It always means "logged locally, not yet in Jira".

## Components

### Buttons
One `Button` component (`src/components/Button.tsx`) with four variants, three sizes and optional tones. A `className` on a Button only positions it; it never restyles it.
- **Rule:** a control is a soft fill (`--control`, `--control-hover`), never an outline. The accent marks only what is on or what comes next.
- **Primary:** solid accent pill, 34px tall, no glow. Used once per view for the main action.
- **Secondary:** a `--control` pill with `text-strong` text; hover fills `--control-hover`.
- **Ghost:** no fill at rest, for Cancel and other low-emphasis actions.
- **Icon:** round, on the 22 / 28 / 34px scale. Icon buttons in a row share one size and one fill.
- **Tones:** `accent`, `ai`, `purple`, `amber`, `danger` recolor a primary fill or tint a secondary fill.
- **Disabled:** 45% opacity.
- **Badges:** a tint of their meaning color without an outline.

### Inputs / Fields
- **Style:** 42px tall, `--control` fill, no outline at rest, `lg` radius, 14px text, `text-faint` placeholder. Captions sit above in 13px/500 `text-strong`, sentence case.
- **Focus:** the border turns signal blue plus the `--focus-ring` halo (3px of blue at 18%).
- **Settings fields autosave**; there is no Save button, only a quiet "Changes save automatically" / "Saving…" status.

### Navigation
- **What's new card:** 364px at the bottom right, above the active work tray, on `bg-card` with the modal shadow. Shows once after an update, takes no focus and blocks nothing. At most three novelties, each with one picture drawn from theme tokens, a benefit as the title and one sentence.
- **Sidebar:** 196px, 32px rows, `sm` radius, 13px/500 labels with a leading 16px icon and the row's ⌘-number in mono at the end. Idle `text-muted`; hover `hover-sepia` + `text-strong`; active `active-sepia` + `text-bright` at 600. Collapsed, only the 20px icons remain in 44px squares, each with a side tooltip. The last row is the sync status and doubles as "Sync now". No badges or counters. Reports, Review and Recap are Labs features and stay out of a fresh install's sidebar.
- **Tabs (`ViewTabs`):** a segmented track above the page head, the same control as any other single choice.

### Segmented control and Switch
- **Segmented:** the one single-choice toggle. Soft `--control` track, active segment on `--segment-on` (or tinted with `.is-accent`).
- **Switch:** 48×28 pill; on state tints the track and slides a blue knob.

### Compact toolbar (week)
One row (`src/styles/toolbar.css`, restyled in `src/styles/calm.css`) with no rule under it: week arrows and range, week number, a small progress ring with the total against the target and, on a second line, what is left and what is not in Jira yet. On the right: the Summary / Timeline switch on a soft track, Accept all while the week has suggestions, the search pill and the Log time pill in the accent.

### Calm workspace
The app has one style, calm workspace, in light and dark. Every view is a rounded sheet (`--bg`, `xl` radius, `--ring-sheet`) lying on the window (`--bg-sidebar`); the sidebar sits on the window with no border. Surfaces are separated by tone and air, not by rules. Resting cards get `--ring-card` instead of a border, and lift with `--shadow-card` on hover. `--bg-soft` is for quiet rows, trays and inset fields; `--bg-wash` is the accent diluted, used for today.

**Preview card** (`TicketPreview`, on `HoverCard`): a short block or row shows its key and title; hovering for a moment, or focusing it, opens a 320px card beside it with the full title, time, note and the first lines of the Jira description. It is read-only and never a click target. Use it instead of a native `title` for anything that stands for a ticket, note or meeting.

There is one accent, a muted sage. It lives on the `--blue` token (the name is historical) with `--accent-soft` behind accent text and `--on-accent` on solid fills. It marks the primary action, progress, focus and today. `--owed` is a warm rust and is only for time that still has to be logged or sent to Jira. Ticket colors appear as small round dots and as the color of the ticket key, never as fills.

Primary actions and the search field are pills (17px radius on a 34px control). Figures use the normal width with tabular numerals.

### Today and Month heads
Same pattern as the week toolbar: a 44px ring, a 20px sentence-case title (weekday with the date beside it, or "June 2026"), and one 12.5px line of figures under it ("8h of 8h", then what is left; hours that still need a Jira ticket in `--owed`). No bottom border and no uppercase mono eyebrow. Month shows its two extra figures as small `--bg-soft` chips under the head. Month day cells are ring-edged cards: a gap day keeps a white card and shows its hours in `--owed`, today gets a 1.5px accent ring, upcoming days are flat `--bg-soft` cells, and weeks are separated by space, with a `--bg-wash` band behind the current week. Today timeline blocks are cards tinted by the kind of time; the rail uses soft cards and a round add button on `--accent-soft`.

### Suggestions and drag
The timelines show at most one suggestion per ticket and day, as a quiet dashed block at its true height; a quarter hour gets one small row (`.is-tiny`) and never grows over its neighbour. A suggestion with no free time near its activity stays off the timeline.

On a timeline, proposed time (suggestions and planned meetings that are not confirmed) has a 1px dash at 42% of its colour over an opaque 5% wash, stronger only on hover. The dash must stay fainter than any logged block. A solid outline or a plain tint reads as logged, so neither is used for proposed time.

In the Week summary a suggestion is an `--accent-soft` card without a border: sparkle and key, the title, one line of meta (time, duration, confidence) and a round accept button on the right. Low confidence is a paler wash, never a dotted border. While a dock card is dragged, its place in the tray stays as an outlined hole and the lifted copy is tilted 2 degrees. The week Timeline uses the Summary day heads and has no rules between columns.

### Log time dialog
Fields sit on `--bg-soft` with no border until focused. Choices (entry type, day, duration) are soft chips; the chosen one is solid accent, or a raised segment for the entry type. The right-hand pane is the day map: the day as it will be with this entry. Its head gives the range, then "logged → with this entry / target" over a two-tone bar. Existing entries are quiet cards; the new entry is the one solid accent block, dragged to move, with a short bar on each edge to resize. The footer has no fill: a text Cancel and one pill for the action.

### Week columns
The Summary layout is a Kanban board (`src/styles/week-cards.css`, restyled in `src/styles/calm.css`). Columns have no rules between them. Each day head is one line: weekday and date on the left, tracked hours over the target on the right, with one 4px progress line underneath (logged time in the accent, local notes lighter) and one line in `--owed` for time not in Jira yet. Today lies on `--bg-wash` with a small "Today" chip. Tickets are cards with a round color dot; notes and rituals are quiet one-line rows on `--bg-soft`. Edit and copy actions float over the top-right corner on hover or focus. Day-level actions (vacation, log time) appear on hover or focus, except on today.

### Active work
The panel under Today and Week is a soft tray (`--bg-soft`, `xl` radius) inset in the sheet: a label with the count and a one-line hint, a rail of ticket cards, and a hide button. Each card has a dotted grip on the left to say it can be dragged, the ticket key, one trailing fact (missing time in `--owed`, logged hours, or the status as plain text) and a one-line title. No status pills or borders.

### Page Header (signature)
`PageHeader` is the shared header for secondary views: mono eyebrow, one page figure with a muted unit and caption, an optional details row, right-aligned actions, and an optional full-width row below. Calendar views (Today, Week, Month) keep the hero figure with the progress ring instead.

### Empty State
One `EmptyState` component: centered icon (`text-faint`), 13px/600 title, 12px `text-dim` hint, optional action. Variants: `compact` (one inline line in lists), `framed` (dashed `lg` slot), `error` (title in `danger-red-soft`).

### Menus, Popovers, Modals
- **Menu:** `card-sepia` panel, `border-strong` outline, `md` radius, modal shadow, 6px padding; items 12.5px with mono shortcut hints, highlighted item tinted 12% blue.
- **Modal:** `raised-sepia`, `xl` radius, modal shadow, 680px default width.
- Overlays enter with a 120ms fade and 4px rise (`cubic-bezier(0.4, 0, 0.2, 1)`); `prefers-reduced-motion` removes it.

### Theme picker
Settings › Appearance lists all 18 themes as tiles (a mini preview drawn in the theme's own colors, its name, a mono LIGHT/DARK tag and six swatches), filtered by All / Dark / Light. Selected tiles get a signal-blue border and check. With "Follow system appearance" on, a tile fills the slot of its own mode, so one light and one dark tile are selected at once.

### App icon
The icon is the week timeline: vertical day tracks with blocks of hours, the last days still empty. Artwork is SVG on the 824px macOS grid in `src/assets/app-icons`, without text, glow or a green and orange pairing. Settings › Appearance offers every icon in `shared/appIcons.ts`; `DEFAULT_APP_ICON` is also the one in the installers. At 48px and below the default uses its three-day `-small` drawing.

### Focus
One keyboard focus ring for every interactive control: a 2px signal-blue outline at 2px offset on `:focus-visible`, set at zero specificity so components can pull it inward (segments use -2px). Text fields use the border + halo instead.

## Do's and Don'ts

### Do:
- **Do** take colors, radii and spacing from the tokens in `src/styles/base.css`; add a token before adding a new literal.
- **Do** use the shared components (`Button`, `PageHeader`, `ViewTabs`, `EmptyState`, `Segmented`, `Switch`, `Menu`, `Popover`) instead of view-local copies.
- **Do** keep one primary button and one big figure per view.
- **Do** define a light-theme counterpart in `:root.theme-light` for every new readable color, and add the token to `THEME_TOKEN_NAMES` with a derivation in `deriveThemeTokens` so palette themes set it too.
- **Do** style components with tokens only; a literal color will not follow the 16 palette themes.
- **Do** check every new view from 430px to 1440px for horizontal overflow.
- **Do** use the amber hatch only for "logged locally, not yet in Jira".

### Don't:
- **Don't** add shadows to in-page content or wrap every block in a card; use rules and tonal steps.
- **Don't** use `--ai` violet outside optional AI features, or meaning colors as decoration.
- **Don't** add badges, unread dots or counters to the sidebar.
- **Don't** set prose, buttons or field captions in mono. Interface text is sentence case; only ticket keys and type badges stay in capitals.
- **Don't** restyle a `Button` through its `className`; add a variant, size or tone instead.
- **Don't** mark a card with a colored stripe on one edge. On the timeline the kind of time is the tint of the whole block: neutral for tickets, purple for meetings, amber for firefighting.
- **Don't** introduce a radius that is not on the scale.

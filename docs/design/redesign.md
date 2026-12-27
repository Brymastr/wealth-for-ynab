# Wealth for YNAB redesign

Design direction, system and build plan for reimagining the frontend so it feels designed rather than generated. Written Dec 26, 2026.

Ask your money was removed on Dec 27, 2026, because YNAB's terms bar sending plan data to outside AI. The Ask parts below and in mockups.html no longer apply; on phones Stats takes Ask's tab.

Open [mockups.html](mockups.html) in a browser to try the working mockups: the timeline drags, the charts respond to hover, the plan picker opens, and the phone tabs and sheets work. All numbers in it are made up.

## Decisions so far

- **Direction: Horizon.** Intaglio and Instrument are kept below so either can be built later.
- **Run both looks side by side.** The current look stays the default. Horizon is switched on in Settings, saved in the browser, and a link with `?ui=new` turns it on (handy on a phone). Pages keep their addresses; there is no separate path.
- **Keep or change list:** the suggestions in [Keep or change](#keep-or-change) apply unless changed later.

## The idea

Wealth for YNAB is about the years, so time is the main control. One draggable timeline sits above every page and every page shares its range. The past is drawn in ivory, and everything after today (forecasts and projections) in one warm coral, so the accent always means the same thing.

## Three directions

All three are dark only and drop the current slate and blue-400, which is the Tailwind default most generated apps use.

### Horizon (chosen)

- **Colour:** graphite surfaces, ivory text, dawn coral for anything after today, toned green and red only for gains and losses.
- **Type:** Geist for the interface, Geist Mono for meta and axis labels, tabular figures everywhere.
- **Signature:** the today line, and the one timeline shared by every page.
- **Why:** calm for daily use, and the single accent carries meaning (future versus past).

### Intaglio

- **Colour:** warm black `#12100e`, card `#1f1b17`, paper ivory text `#efe7d6`, verdigris accent `#5fb3a1`, a little gold `#c9a36a`.
- **Type:** big figures in Newsreader serif, like the numbers on a banknote; a sans for body text.
- **Signature:** fine engraved double rules under key figures, used sparingly.
- **Catch:** the most distinctive, but serif figures are harder to scan in dense tables such as Capital gains and Contribution room. Those tables should keep a sans with tabular figures.

### Instrument

- **Colour:** near-black `#0a0b0d`, card `#16181c`, cool grey text `#d9dde5`, one lilac accent `#b9a6ff`, mint `#6ee7b7` for gains.
- **Type:** JetBrains Mono throughout.
- **Signature:** keycaps and a command palette on Cmd+K; dense tables.
- **Catch:** fast for a power user, but reads like a developer tool to people who might pay for Pro.

Any of the three can be built on the same switch as Horizon, as another value of the setting, because each is a set of tokens plus a few component choices.

## Horizon system

### Colour tokens

| Token | Value | Use |
| --- | --- | --- |
| Rail | `#09090a` | Deepest surface, nav rail |
| Page | `#0d0d0e` | Background |
| Card | `#141415` | Raised once |
| Raised | `#1c1c1e` | Active row, input, popover |
| Raised 2 | `#242427` | Segmented thumb, hover on raised |
| Hairline | ivory at 8% | Borders |
| Hairline strong | ivory at 14% | Popover and frame edges |
| Ink | `#ecebe6` | Primary text, past data |
| Ink 2 | `#a6a49e` | Secondary text |
| Ink 3 | `#8a8883` | Meta, axis labels, icons |
| Dawn | `#ff8f6b` | Today line, forecasts, projections, focus ring |
| Dawn light | `#ffb39a` | Dawn as text on dark tints |
| On dawn | `#1c0e09` | Text on a dawn fill |
| Up | `#5cc48f` | Gains only |
| Down | `#f0716c` | Losses only |

Depth comes from surface steps and hairlines, not shadows. Only floating things (popovers, sheets) get a soft neutral shadow. No gradients between hues, no glows.

### Type

| Use | Size and weight |
| --- | --- |
| Headline figure | 48, 500, tabular, -0.025em |
| Page title | 28, 500 |
| Card figure | 22 to 24, 500, tabular |
| Body and nav | 14, 400 and 500 |
| Meta and axis labels | 12, 400, Geist Mono |

Sentence case everywhere. One money format: `$214,860`, signed `+$3,412` and `−$1,551` with a real minus. `$87k` only on chart axes.

### Radius and spacing

4px grid. Controls 8 to 10, cards 14, panels and popovers 14 to 16, phone sheets 20 at the top corners. Nav rows 34 tall, rail 232 wide, page padding 24 to 32.

### Motion

One easing curve everywhere: `cubic-bezier(0.22, 1, 0.36, 1)`. Only colour, opacity and transform animate. Nothing loops.

| What moves | How | With reduced motion |
| --- | --- | --- |
| Hover, press, toggles | 140 ms colour or surface step, press scales to 0.97 | Colour change only, instant |
| Menus, popovers, tooltips | 200 ms fade and 6 px rise from where they open | Appear in place |
| Sheets, segmented thumb, tab pill | 320 to 380 ms slide | Jump to the end |
| Range change on a chart | 420 ms zoom of the axis, numbers count to the new value | Redraw at once |
| Forecast look-ahead | Cone unrolls from the today line | Redraw at once |
| Page load | One 300 ms fade and rise of the content | No entrance |

### Controls

- **Buttons:** primary is an ivory fill with dark text and a soft top highlight; secondary is the raised surface with a hairline; ghost is text only.
- **Segmented control:** one component for date presets, forecast months, stats views and anything with two to five options. The thumb slides to the chosen option.
- **Switch:** dawn when on.
- **Timeline:** a strip showing the whole plan's history plus the coral projection, a lighter window for the chosen range, two handles that drag and move with arrow keys. Presets 1Y, 3Y, 5Y and All beside it; presets longer than the plan's history are disabled.
- **Charts:** muted grid, mono labels on the right, past line in ivory with a faint ivory fill, coral dashed projection with a band, a today line. Hover or touch moves a crosshair and the page's headline figure describes that month, instead of a floating tooltip.
- **Stat cards:** a label, a figure and what it compares to. No icon tiles, sparklines or mini charts.
- **Lists that rank:** thin bars, the one that matters in dawn, the rest in ink 3.

## Reworked flows

- **Sign in and pick a plan:** after YNAB sign-in, the plan picker opens from the plan name at the top of the rail (popover on desktop, bottom sheet on phone) instead of a full-screen overlay. "Budgets" becomes "Plans", YNAB's current word.
- **Moving between pages:** desktop has a left rail grouped into Overview (Net worth, Income, Forecast), Investing (Capital gains, Contribution room) and Insights (Stats, Ask), with Settings and Sign out at the bottom. Phone has bottom tabs (Net worth, Income, Forecast, Ask, More), with the rest in the More sheet.
- **Picking dates:** one range for every page, kept in the address so refreshes and shared links keep it. On phone, a date pill opens a sheet with the presets and a larger timeline.
- **Reading charts:** the chart and the headline are one control. Let go and the figure counts back to the latest month. Projected months show "Likely between X and Y".
- **Forecast:** changing the look-ahead unrolls the cone; including a one-off moves the cone and figures together.
- **Ask:** the question box docks at the bottom; answers come back as text with small bars.
- **Waiting:** loading states shaped like the page instead of "Loading YNAB Data...".

## What read as generic before

From the dev site's mock data at desktop and phone widths, Dec 26, 2026.

- Eleven top bar buttons split around a centred plan name, which overlapped the Net Worth button at 1440 px. Settings, Budgets and Logout sat beside pages as if they were pages.
- On phones the logo was the menu button, opening a 2 by 4 grid over the page.
- Three different toggle styles: date presets, Forecast's month pills and Stats' tabs.
- Each page had its own date range, and Forecast had none.
- The plan picker and settings overlays still used the 2021 design: thin uppercase 6xl titles, "Go!", a radial glow, the page showing through below.
- Stat cards with icon tiles, Title Case labels, figures big enough to overflow, and Worst Month in red with no minus sign.
- Landing page with gradient text, blue and green glows, a pill badge, a glow under the button, four equal icon cards and a gradient closing card.
- Mixed number formats: `$87k`, `$132,375` and `−$21,500.00` on neighbouring screens.
- Slate and blue-400 everywhere, with the Tailwind 3 palette copied into `web/src/assets/styles/index.css`.
- A text-and-spinner loading state, and Ask's sparkle icon and yellow badge.

## Keep or change

| Item | Suggestion | What changes |
| --- | --- | --- |
| Logo mark and wordmark | Keep | Same mark, in dawn; wordmark set in Geist as "wealth for ynab" |
| "Discover your wealth" | Keep | Solid ivory instead of the gradient word |
| Random sample chart on the landing page | Keep | Morphs to new numbers and shows the coral projection |
| "Made by Brycen" | Keep | Moves to the footer line |
| Plan picker (full screen) | Change | Popover on desktop, sheet on phone; "Budgets" becomes "Plans" |
| Settings page | Change | Its switches, including the new look switch, move into a small menu at the bottom of the rail |
| Date range slider | Change | Becomes the shared timeline, keeping its presets and the 1Y fix |
| Randomize Dummy Data button | Change | Only on mock data, moved into the rail menu |

## Build plan

Each PR goes into main with desktop and phone screenshots of every screen it touches, current look and Horizon side by side, and browser checks updated in the same PR. The current look stays the default throughout.

1. **Switch and foundations.** The look setting (Settings switch, saved in the browser, `?ui=new` link), Horizon's tokens scoped under a root attribute, Geist and Geist Mono, one money formatter, shared Button, Segmented, Switch and Card components. In the current look nothing should change visibly.
2. **Shell and navigation.** Left rail and bottom tabs with the More sheet, the plan popover and sheet, settings in the rail menu, short page transitions. Horizon only; the current nav stays for the current look.
3. **Shared timeline.** One date range composable read by Net worth, Income, Stats, Gains and Room, the timeline component, the range kept in the address, arrow keys on the handles.
4. **Charts and motion.** Hover and touch drive the headline figure, numbers count to new values, axis zoom on range change, the today line and coral projection, the forecast cone unroll. Chart.js stays, with one small plugin for the today line and crosshair.
5. **Remaining pages.** Income, Room, Gains, Stats and Ask in Horizon's cards, tables and controls. Stats' tabs become a segmented control that scrolls on phones.
6. **Landing and waiting states.** The Horizon landing page and loading states shaped like each page.

Risks: running two looks doubles the screenshots and some browser checks until the current look is retired; each page owns its own date range today, so PR 3 touches every page's data setup; Chart.js animates data changes on its own and needs tuning to zoom rather than bounce.

---

The review used the unslop skill (`.claude/skills/unslop`) by Damir Sokolovsky, CC BY 4.0.

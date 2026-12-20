# Task Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the eight top-level tabs with four persistent task-oriented sections while preserving every existing MNEMYTH feature and local user data.

**Architecture:** Keep the existing eight views and rendering functions. Extend `show(t)` with primary-section mapping and secondary navigation, then adapt the atlas tools and CSS for mobile and desktop without introducing a framework or changing data formats.

**Tech Stack:** Static HTML, CSS, vanilla JavaScript, PWA service worker; browser-based verification; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-20-task-navigation-design.md`

## Global Constraints

- Use the existing static HTML/CSS/JavaScript architecture; do not add libraries, build tooling, or dependencies.
- Keep all eight existing view IDs and their rendering functions available: `cards`, `personal`, `parts`, `overview`, `sources`, `library`, `study`, `favorites`.
- Preserve imported books, bookmarks, favorites, deck contents, review progress, and current localStorage/IndexedDB formats.
- Keep the current color and typography system.
- On phones, atlas cards use one column; on wide screens, use the adaptive grid.
- The four primary sections are «Атлас», «Древо», «Читать», «Учить» on every screen size.
- Character search appears only in «Атлас»; book-text search remains inside the reader.
- The project has no automated test harness: do not add test files or scaffolding. Verify behavior in a real browser and run JavaScript syntax checks.
- Do not commit changes unless the user explicitly asks for a commit.

## Review Focus

- Cross-section navigation: opening a card, tree, reference, or favorite must select the correct primary section and show the intended view; covered by Task 1, Step 5.
- Audit mode: disabling «Сверка с книгами» while viewing `sources` must return to `cards`, hide source-only controls, and leave no blank view; covered by Task 1, Step 6.
- Favorites return path: opening favorites from any primary section and pressing «← Назад» must restore that section and its internal view; covered by Task 1, Step 5.
- Fixed navigation and scrolling: the last card, reader controls, and footer must remain visible above the bottom panel and phone safe area; covered by Task 2, Step 5.
- Empty/local states: empty favorites, no imported books, and an existing saved deck must render without errors or data resets; covered by Task 3, Step 4.

---

### Task 1: Primary and secondary navigation

**Files:**
- Modify: `index.html:74-82` — replace the top tab list, add primary/secondary navigation and the favorites button.
- Modify: `index.html:87,104-106,122-127` — extend view state and preserve favorites return navigation.
- Modify: `mnem.js:51,60` — render the favorites back button and keep the existing tab hook compatible.
- Modify: `mnem.css:1` — style the persistent bottom panel and active states.

**Interfaces:**
- Consumes: existing `show(t)`, `go(id, act)`, `tab`, global delegated handling of `[data-tab]`, and `window.mnemTab(t)`.
- Produces: `const primaryTabs = {cards:'cards', personal:'personal', parts:'personal', overview:'personal', sources:'library', library:'library', study:'study', favorites:null}`; `let returnTab = 'cards'`; primary buttons with `data-tab="cards|personal|library|study"`; secondary buttons with the existing view names.

- [ ] **Step 1: Record the failing browser baseline**

Serve the project with `python3 -m http.server 8000` and open `http://localhost:8000` in a real browser. In the console, run:

```js
document.querySelectorAll('.primary-nav [data-tab]').length
```

Expected: `0`, because the four-section navigation does not exist yet.

- [ ] **Step 2: Replace the top-level tab list**

In `index.html`, remove the current eight-button top `.tabs` list. Add a header button with `data-tab="favorites"`, accessible name «Избранное», and the visible star `☆`.

Add this navigation structure using the project's existing button idioms:

```html
<nav class="primary-nav" aria-label="Основные разделы">
  <!-- Four .bottom-tab buttons, in this exact order: -->
  <!-- data-tab=cards → Атлас; personal → Древо; library → Читать; study → Учить -->
</nav>
```

Use simple inline text glyphs already used by the approved mockup, with visible text labels. Give the initial «Атлас» button `aria-current="page"`; do not add `role="tab"` to the primary navigation.

Above the views, add `#treeTabs` and `#readTabs` using `.tabs` and `.tab`:

- `#treeTabs`: `personal` = «Личное», `parts` = «По частям», `overview` = «Общее».
- `#readTabs`: `library` = «Библиотека», `sources` = «Источники» with class `fry-ui`.

Both containers start hidden. Each secondary button keeps `role="tab"` behavior through the existing `.tabs`/`aria-selected` pattern.

- [ ] **Step 3: Extend `show(t)` without changing the view IDs**

Add the `primaryTabs` mapping and `returnTab` state near the existing `tab` declaration exactly as defined in this task's Interfaces block.

At the start of `show(t)`, when `t === 'favorites'` and the current `tab !== 'favorites'`, assign `returnTab = tab`. Preserve the existing view rendering and `window.mnemTab(t)` calls, then add:

- `#treeTabs.hidden = !['personal','parts','overview'].includes(t)`.
- `#readTabs.hidden = !['library','sources'].includes(t)`.
- For every `.primary-nav [data-tab]`, compare its `data-tab` with `primaryTabs[t]`; set/remove `aria-current="page"` and toggle `.active` accordingly.
- Continue setting `.tab[aria-selected]` from the exact current view, so `parts` and `overview` activate their own secondary buttons.

In `renderFavorites()`, add a «← Назад» button with `id="favoritesBack"` and bind it to `show(returnTab)`. Do not give it `data-tab`, because its destination is dynamic.

Keep `setAudit(false)` behavior for `sources`; do not change `go(id, act)` except where a selector requires the new markup.

- [ ] **Step 4: Style the primary panel**

In `mnem.css`, add focused styles for `.primary-nav` and `.bottom-tab`:

- Fixed to the bottom, centered, at most `640px` wide and no wider than the viewport.
- Four equal columns, visible labels, minimum 44px target height, high-contrast active state, and `:focus-visible` styling consistent with the app.
- `z-index` above ordinary content but below dialogs.
- Body bottom padding equal to the panel height plus `env(safe-area-inset-bottom)`; preserve existing horizontal safe-area rules.

Do not change the card grid in this task.

- [ ] **Step 5: Verify all navigation and return paths**

In the browser, confirm the console baseline now returns `4` and the labels are exactly «Атлас», «Древо», «Читать», «Учить». Exercise these paths and assert both the visible view and `aria-current` primary button after each:

1. «Древо» → all three secondary modes.
2. «Читать» → «Библиотека» and, with audit enabled, «Источники».
3. A card's «Древо» action → `personal` and primary «Древо».
4. A book reference → `library` and primary «Читать».
5. From `parts`, open favorites → «← Назад» → `parts` with primary «Древо».
6. From `library`, open favorites → «← Назад» → `library` with primary «Читать».
7. «Учить» → `study`; a quiz answer's «Карточка» action → `cards` and primary «Атлас».

Expected: no console errors, no blank views, and exactly one `aria-current="page"` except in favorites, where none is required.

- [ ] **Step 6: Verify audit and keyboard behavior**

Enable audit, open `sources`, then disable audit. Expected: `cards` is visible, «Атлас» is current, and the sources secondary button is hidden by the existing `fry-ui` mechanism.

Navigate all primary and secondary buttons using Tab, Shift+Tab, Enter, and Space. Expected: visible focus, one activation per key press, and no focus trapped behind the bottom panel.

- [ ] **Step 7: Run syntax checks**

Run: `node --check mnem.js`

Expected: exit code `0` with no output. Reload the browser once more to parse the inline script in `index.html`; expected: no syntax errors and working navigation.

### Task 2: Atlas tools and responsive content

**Files:**
- Modify: `index.html:76-77` — scope search to the atlas and add the expandable filter panel.
- Modify: `mnem.js:60` — remove obsolete global tool visibility logic.
- Modify: `mnem.css:1` — one-column mobile cards, filter panel, and scroll clearance.

**Interfaces:**
- Consumes: Task 1's `show(t)` and navigation; existing `#q`, `#suggest`, `#cardfilters`, `#leg`, `#book`, `#group`, `#verify`, `#alpha`, `#count`, and `#out`.
- Produces: `.tools` nested inside `#v-cards`; `.filter-panel` containing the detailed filters; mobile `.grid { grid-template-columns: 1fr; }` under the existing 600px breakpoint.

- [ ] **Step 1: Record the failing responsive baseline**

At a 390px-wide viewport, inspect `getComputedStyle(document.querySelector('.grid')).gridTemplateColumns` after rendering cards. Expected before the change: more than one track where two narrow cards fit.

Switch to `personal`. Expected before the change: the global character search remains visible unless the old `mnemTab` rule hides it for the selected view.

- [ ] **Step 2: Move atlas-only tools into the atlas view**

Move the entire `.tools` element, including `#q` and `#suggest`, inside `#v-cards` before `#out`. This makes the existing view visibility mechanism hide character search outside `cards`.

Remove the `.tools.hidden = ...` statement from `window.mnemTab` in `mnem.js`; retain its render calls and `refreshButtons()`. Leave `show(t)`'s suggestion reset intact.

- [ ] **Step 3: Add the filter panel without rewriting filter logic**

Keep `#leg` visible under the search as the quick category controls. Wrap the book, group, verification, and alphabet controls in:

```html
<details class="filter-panel">
  <summary>Фильтры и сортировка</summary>
  <!-- Existing .filters controls, with their original IDs -->
</details>
```

Keep `#count` visible when the panel is closed by placing it outside the collapsible area. Do not rename any input or change the existing event handlers. Style `.filter-panel` and its summary with the existing panel, border, focus, and pointer idioms; allow `#leg` to scroll horizontally on narrow screens without wrapping the whole page.

- [ ] **Step 4: Make cards and scrolling adaptive**

At the existing `@media(max-width:600px)` breakpoint, set `.grid` to exactly one column. Outside it, retain the current responsive auto-fill grid. Ensure open cards, relationship panels, reader content, and footer have enough bottom clearance to scroll fully above the fixed navigation added in Task 1.

- [ ] **Step 5: Verify search, filters, layout, and clearance**

At 390px and at a desktop viewport of at least 1024px, verify:

1. `#q` is visible only in `cards`; the reader retains its own `#bookQuery`.
2. Every original filter ID still exists exactly once and filtering/sorting produces the same cards as before.
3. Opening and closing «Фильтры и сортировка» works with mouse, Enter, and Space; `#count` remains visible.
4. At 390px, the computed grid has one track; at 1024px, it has multiple tracks when enough cards are rendered.
5. Search suggestions remain within the viewport and dismiss by clicking outside `.tools`.
6. The last card, last reader control, and footer can all scroll completely above `.primary-nav`; no horizontal page scrollbar appears.
7. Landscape phone layout and `env(safe-area-inset-bottom)` padding do not cover content.

Run `node --check mnem.js`; expected: exit code `0`.

### Task 3: Offline update and end-to-end regression

**Files:**
- Modify: `sw.js:1` — bump the application cache version.
- Modify: `README.md:5-10` — document the four-section navigation.
- Verify: `index.html`, `mnem.js`, `mnem.css` — final integrated behavior from Tasks 1 and 2.

**Interfaces:**
- Consumes: the complete navigation and responsive atlas from Tasks 1 and 2.
- Produces: cache name `mnem-v2-20261220` and user-facing documentation matching the new navigation.

- [ ] **Step 1: Update the cache and documentation**

Change `CACHE` in `sw.js` to `mnem-v2-20261220`. In README's «Что внутри» section, briefly document «Атлас», «Древо», «Читать», and «Учить», including favorites behind the star and the three tree modes. Do not change statements about data storage or book imports.

- [ ] **Step 2: Run static checks and inspect the final diff**

Run:

```bash
node --check mnem.js
node --check sw.js
git diff --check
```

Expected: all commands exit `0`; `git diff --check` prints nothing. Inspect `git status --short` and remove only temporary files created by this implementation or its verification.

- [ ] **Step 3: Verify the offline update in the served app**

Load the app online, allow the updated service worker to install, close/reopen the tab, then load it again with the network disabled. Expected: the new four-section interface loads offline, and no old-cache request errors appear in the console.

- [ ] **Step 4: Run the final real-browser regression matrix**

Using a browser profile with existing test data where available, verify:

1. Empty favorites shows its explanatory message; adding a favorite updates the list; returning to a card/tree works.
2. Library with no imported books shows import controls and no exception; with an imported test book, opening a chapter, changing chapters, searching text, and adding a bookmark still work.
3. An existing deck retains its card count, due dates, levels, and progress after reload; starting review and answering a card still work.
4. Card search, category toggles, detailed filters, inline card expansion, relationship links, all three trees, and source references work.
5. At 390px and 1024px, primary navigation remains usable, content is not obscured, keyboard focus is visible, and the console has no application errors.
6. Compare localStorage snapshots before and after navigation-only actions: no favorites, deck, positions, bookmarks, or audit keys change unless their corresponding feature is explicitly used.

Expected: every item passes. If a pre-existing unrelated defect appears, record it separately rather than expanding this change.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

All commands use `pnpm` and are run from the repo root.

```bash
# Install dependencies
pnpm install

# Dev server for the site (http://localhost:5173)
pnpm dev

# Build (nx orchestrates dependency order; site builds into ../../docs)
pnpm build         # everything
pnpm build:site    # site only

# Lint / typecheck
pnpm lint
pnpm typecheck    # tsc -b in each package

# Refresh the cached Historia timeline data from Wikidata (run with bun).
# Writes packages/site/src/data/<layer>.json. WDQS rate-limits ~1 req/min,
# so the CLI spaces requests and retries; use --layer to fetch just one.
pnpm --filter site fetch:historia
pnpm --filter site fetch:historia -- --layer cities

# Refresh the cached Guadalajara map data (src/data/guadalajara.json), same
# rate-limit handling; use --city to refetch just one municipality.
pnpm --filter site fetch:guadalajara
pnpm --filter site fetch:guadalajara -- --city zapopan
# Both Wikidata scripts send a User-Agent with the repo URL; set WDQS_CONTACT to add an
# email per Wikimedia's User-Agent policy.

# Refresh only the Spanish/English names in the cached Wikidata data (~10s, no
# WDQS). The two fetches above already include this step.
pnpm --filter site fetch:labels

# Refresh the cached census map data from INEGI (src/data/censo.json). No API
# token needed; takes ~10s.
pnpm --filter site fetch:censo
```

## Architecture

This is a pnpm monorepo managed by Nx with two packages:

### `packages/site` — the active app

A React + Vite single-page app that renders an interactive map of the Guadalajara metropolitan area (Guadalajara, Zapopan, Tlaquepaque, Tonalá). Key pieces:

- **`src/guadalajara.ts`** — dependency-free types/helpers for the map: `CITIES` (metro-area municipality QIDs), the cached `PlaceData` shape, and `placesFromData()` which merges/de-dupes cities into a `Map<QID, Place>`. Places have coordinates, label, `instanceOf` types, and optional `es`/`en` Wikipedia links.
- **`src/guadalajara.sparql.ts`** + **`scripts/fetch-guadalajara.ts`** — the offline-only query (items transitively located in each city with an en/es Wikipedia article) and the CLI that writes `src/data/guadalajara.json`. Shared WDQS retry/User-Agent logic is in `scripts/wdqs.ts`.
- **`src/icons.tsx`** — defines the `markers` object which maps category names to Leaflet icons and Wikidata `instanceOf` label strings. `iconFor(instanceOf: Set<string>)` walks `markers` in order to find the first matching category. SVG icons are served as static assets from the `docs/` output directory.
- **`src/App.tsx`** — the router (React Router `HashRouter`; hash routing is required for static GitHub Pages hosting). `/` redirects to `/guadalajara`.
- **`src/routes/Guadalajara.tsx`** — the map view. Lazy-loads `src/data/guadalajara.json` (dynamic `import()`, so it's a separate chunk) on mount; no live Wikidata calls. Uses `react-leaflet` and `@mrkev/marked-subbable` for reactive state (`mSet`/`useLink`); the sidebar toggle panel drives which marker categories are visible via the `sel` set.
- **`src/routes/Censo.tsx`** — a choropleth of 2020 census indicators by AGEB (census tract). Lazy-loads `src/data/censo.json`; indicators, weighting and quantile classes are in the dependency-free **`src/censo.ts`**.
- **`scripts/fetch-censo.ts`** — the CLI that joins INEGI's AGEB boundaries (Marco Geoestadístico API) to the 2020 census CSV on `cvegeo` and writes `src/data/censo.json`. Withheld census values (`*`) are cached as `null`, never 0. To add a variable, add its column to `COLUMNS` and an entry to `INDICATORS` in `src/censo.ts`, then refetch.
- **`src/routes/Historia.tsx`** — a timeline of pre-Columbian peoples / nations / cities. It reads **only** the cached JSON in `src/data/*.json` (no live Wikidata calls); per-layer toggles colour and show/hide each layer.

**Languages** (Spanish and English; the nav button switches, the choice is saved in `localStorage`, and the default follows the browser):
- **`src/i18n.ts`** — every UI string for both languages, plus `useLang()` (`{ lang, t }`) and `setLang()`. Add new UI text here, never inline in a component; the `Strings` type makes a missing translation a type error.
- **`src/lang.ts`** — the dependency-free `Lang` / `Label` types. Names from Wikidata are cached as `label: { es, en }`.
- **`scripts/labels.ts`** — fetches those names from the Wikidata API (not WDQS), falling back to the other language when one is missing.

**Historia data pipeline** (Wikidata has no clean "is Mesoamerican" predicate, so each layer is a generic class + a country-in-region constraint):
- **`src/historia.sparql.ts`** — the SPARQL selectors, query builder, and parsing. Used **offline only**. See the in-file comments for the query-design rationale (e.g. why `VALUES` is scoped per-branch, and why the human-migration filter is omitted — both to stay under the 60s WDQS timeout).
- **`scripts/fetch-historia.ts`** — a commander CLI (run via bun) that executes each selector and writes the parsed `Entity[]` to `src/data/<layer>.json`.
- **`src/historia.ts`** — the dependency-free shared types/helpers the client imports (no `wikibase-sdk`).

**Build output**: Vite builds directly into `../../docs/` (the repo root `docs/` folder), which is served as a GitHub Pages site. The `base: "./"` config makes asset paths relative so GitHub Pages routing works correctly.

### `packages/mexico` — unused library stub

This package exists but is not actively used. Its `src/` contains only placeholder files (`add.ts`, `index.ts`) and the `package.json` has unfilled TODO fields. Ignore it unless explicitly working on it.

## Key dependencies

- `react-leaflet` / `leaflet` — map rendering
- `wikibase-sdk` — builds SPARQL query URLs and simplifies results
- `betterknown` — parses WKT geometry strings (coordinates come from Wikidata as WKT `POINT(lon lat)`)
- `@mrkev/marked-subbable` — reactive state library (local, linked from a sibling repo at `play_play/substate`)
- shadcn (`base-vega` style, Base UI primitives) + Tailwind CSS v4 — UI components in `src/components/ui/`, generated with `pnpm dlx shadcn@latest add <name>` from `packages/site`. `src/index.css` must import `shadcn/tailwind.css` (it defines the `data-checked`/`data-horizontal`/… variants Base UI needs)

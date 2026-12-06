# Bangkok plot feasibility

Draw a plot on a map in Bangkok, pick a building type, and see what the law lets you build: rules, the allowed space, and four concept designs with a pass/fail checklist, in 3D among the real buildings around it.

Live: https://bangkok-plot-feasibility.kanakkholwal-e69.workers.dev

## Scope

- One zone: ย.7, medium-density residential, Bangkok Comprehensive Plan B.E. 2556.
- Building types: condominium, apartment, hotel, office.
- Rules: FAR, open space, road and neighbour setbacks, height vs road width, high-rise and extra-large conditions, station and road-width exceptions, parking.
- Every rule cites its clause and source (Plan 2556, Ministerial Regulations 7, 33, 55, Bangkok Ordinance 2544). Research notes and confidence per rule are in [research.md](research.md).

## Run

```sh
pnpm install
pnpm dev
pnpm test    # rules engine
pnpm build   # static site in build/
```

Deploy: `pnpm build && npx wrangler deploy`.

## Layout

- `src/lib/rules/`: zone values, building types, citations.
- `src/lib/engine/`: envelope, designs, checklist. Pure functions, no UI.
- `src/lib/geo/`: polygon offsets (Clipper) and projection.
- `src/lib/site/`: surrounding buildings and roads, road detection for plot edges.
- `src/lib/three/`: three.js custom layer drawing the envelope and design on the map.
- `scripts/bake-site.mjs`: bakes OSM data for a bounding box into `static/data/`.

## Known limits

- Surroundings are baked OSM data for the On Nut demo area.
- Zone is fixed to ย.7; the tool does not look up the zone of an arbitrary plot.
- Road width is estimated by road class unless you enter the right-of-way width.
- Indicative only. Not legal or architectural advice.

Map data: OpenStreetMap contributors, ODbL. Tiles: OpenFreeMap.

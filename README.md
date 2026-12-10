# Houston offenses 2024 map

Choropleth of Houston Police Department 2024 NIBRS offenses (about 257k reported offenses) by census tract, super neighborhood or police beat. React + plain `maplibre-gl` (no deck.gl), CARTO dark-matter basemap.

## Run

```
npm install
npm run dev        # http://localhost:5174
npm run build      # tsc + vite build
npm run check      # sanity checks on the data files
```

## Boundary files (required for the map to draw)

The data has no latitude/longitude, so areas are joined to polygons by key. Put these in `public/data/`:

| File | Key property | Matches |
| --- | --- | --- |
| `tracts.geojson` | `GEOID` | 11-digit tract GEOID |
| `neighborhoods.geojson` | `geo_id` | super neighborhood code, e.g. `K073` |
| `beats.geojson` | `beat` | beat, e.g. `6B10` |

Property names are set in one place, `src/constants.ts` (`LEVELS`). Without a file the app shows an on-screen notice for that level and everything else (filters, questions modal, compass, numbers) keeps working.

Built by three scripts, each run once by hand (outputs live in `public/data/`):

- Tracts: `npm run boundaries` (`scripts/fetch-boundaries.mjs`) downloads Census TIGER/Line 2020 Texas tracts (about 25 MB zip, needs network), keeps the counties present in `tract_summary.json` plus Harris, Fort Bend and Montgomery, rounds to 5 decimals, simplifies, and writes `tracts.geojson`.
- Neighborhoods: `node scripts/convert-cta.mjs` converts the City of Houston super neighborhood FlatGeobuf (`../kcta2020.fgb`) to `neighborhoods.geojson` (143 polygons).
- Beats: `node scripts/convert-beats.mjs` converts the HPD beats GeoJSON (`../COH_Houston_Police_Beats*.geojson`, property `Beats`) to `beats.geojson` (121 polygons).

The data has 128 beats, so 11 have no polygon. The app states how many offenses that is under the headline: they are counted in the total but not drawn.

## Data refresh from Databricks

Export columnar JSON into `public/data/`: `tract_facts.json`, `neighborhood_facts.json`, `beat_facts.json` (`{dims, cols}`; rows are additive and filtered by dimension codes, with -1 for null), plus `tract_summary.json` (population, used for rates) and `neighborhood_names.json`. Then run `npm run check`.

## Layout

`src/data.ts` loads a level's facts lazily and sums filtered rows into typed arrays (memoized); `store.ts` holds filters and mirrors them into the URL hash (Share link); `camera.ts` holds bearing, pitch and map commands for `MapView.tsx` and `RotateWidget.tsx`; `Questions.tsx` is the red "?" modal whose Show me buttons apply filters.

Source: Houston Police Department 2024 NIBRS data. Rates are hidden where tract population is under 500.

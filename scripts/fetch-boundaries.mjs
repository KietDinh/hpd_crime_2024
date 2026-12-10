// Builds public/data/tracts.geojson from Census TIGER/Line 2020 Texas tracts.
// Run once with: npm run boundaries   (downloads ~25 MB from census.gov)
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { read } from 'shapefile';

const URL_ZIP = 'https://www2.census.gov/geo/tiger/TIGER2020/TRACT/tl_2020_48_tract.zip';
const DATA = new URL('../public/data/', import.meta.url);
const TOLERANCE = 1e-4;
const DECIMALS = 5;

const summary = JSON.parse(readFileSync(new URL('tract_summary.json', DATA), 'utf8'));
const counties = new Set(['201', '157', '339', ...Object.keys(summary).map((g) => g.slice(2, 5))]);

const res = await fetch(URL_ZIP);
if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
const pick = (ext) => files[Object.keys(files).find((n) => n.endsWith(ext))];
const { features } = await read(pick('.shp'), pick('.dbf'));

const round = (n) => Number(n.toFixed(DECIMALS));

function simplify(pts) {
  const keep = new Uint8Array(pts.length);
  const mid = pts.length >> 1;  // rings are closed (first = last), so split once before running Douglas-Peucker
  keep[0] = keep[mid] = keep[pts.length - 1] = 1;
  const stack = [[0, mid], [mid, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1e-12;
    let worst = -1, dist = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((by - ay) * pts[i][0] - (bx - ax) * pts[i][1] + bx * ay - by * ax) / len;
      if (d > dist) { dist = d; worst = i; }
    }
    if (dist > TOLERANCE && worst > 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
  }
  return pts.filter((_, i) => keep[i]).map(([x, y]) => [round(x), round(y)]);
}

const rings = (polys) => polys.map((poly) => poly.map(simplify)).filter((p) => p[0].length >= 4).map((p) => p.filter((r) => r.length >= 4));

const out = features
  .filter((f) => counties.has(f.properties.COUNTYFP) && f.properties.STATEFP === '48')
  .map((f) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const kept = rings(polys);
    return { type: 'Feature', properties: { GEOID: f.properties.GEOID }, geometry: { type: 'MultiPolygon', coordinates: kept } };
  })
  .filter((f) => f.geometry.coordinates.length);

writeFileSync(new URL('tracts.geojson', DATA), JSON.stringify({ type: 'FeatureCollection', features: out }));
const missing = Object.keys(summary).filter((g) => !out.some((f) => f.properties.GEOID === g));
console.log(`Wrote ${out.length} tracts for counties ${[...counties].join(', ')}. Summary tracts without a polygon: ${missing.length}`);

// Converts ../COH_Houston_Police_Beats_view_*.geojson (property Beats = beat id) to public/data/beats.geojson.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const file = readdirSync(root).find((f) => /^COH_Houston_Police_Beats.*\.geojson$/.test(f));
const fc = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const round = (n) => Number(n.toFixed(5));
const ring = (r) => r.map(([x, y]) => [round(x), round(y)]);
const features = fc.features.map((f) => ({
  type: 'Feature',
  properties: { beat: f.properties.Beats, division: f.properties.Division },
  geometry: { type: f.geometry.type, coordinates: f.geometry.type === 'Polygon' ? f.geometry.coordinates.map(ring) : f.geometry.coordinates.map((p) => p.map(ring)) },
}));
writeFileSync(new URL('../public/data/beats.geojson', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }));
console.log(`Wrote ${features.length} beats`);

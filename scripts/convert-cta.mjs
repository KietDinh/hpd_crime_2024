// Converts ../kcta2020.fgb (FlatGeobuf, property geo_id = K### code) to public/data/neighborhoods.geojson.
import { readFileSync, writeFileSync } from 'node:fs';
import { geojson } from 'flatgeobuf';

const fc = geojson.deserialize(new Uint8Array(readFileSync(new URL('../../kcta2020.fgb', import.meta.url))));
const round = (n) => Number(n.toFixed(5));
const ring = (r) => r.map(([x, y]) => [round(x), round(y)]);
const features = fc.features.map((f) => ({
  type: 'Feature',
  properties: { geo_id: f.properties.geo_id, name: f.properties.name },
  geometry: { type: f.geometry.type, coordinates: f.geometry.type === 'Polygon' ? f.geometry.coordinates.map(ring) : f.geometry.coordinates.map((p) => p.map(ring)) },
}));
writeFileSync(new URL('../public/data/neighborhoods.geojson', import.meta.url), JSON.stringify({ type: 'FeatureCollection', features }));
const [x, y] = features[0].geometry.coordinates[0][0];
console.log(`Wrote ${features.length} neighborhoods; first vertex ${x}, ${y}`);

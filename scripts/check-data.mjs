// Sanity checks on the exported facts files. Run: npm run check
import { readFileSync } from 'node:fs';

const load = (f) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failed++; };
const sum = (a) => a.reduce((s, v) => s + v, 0);

const summary = load('tract_summary.json');
const summaryTotal = sum(Object.values(summary).map((s) => s.offenses));
const totals = {};

for (const [file, keyCol] of [['tract_facts.json', 'ct_2020'], ['neighborhood_facts.json', 'neighborhood_code'], ['beat_facts.json', 'beat']]) {
  const { dims, cols } = load(file);
  const n = cols.offenses.length;
  totals[file] = sum(cols.offenses);
  ok(Object.values(cols).every((c) => c.length === n), `${file}: all columns have ${n} rows`);
  ok(Object.keys(dims).every((d) => cols[d].every((c) => c >= -1 && c < dims[d].length)), `${file}: dimension codes are within range`);
  ok(cols.month.every((m) => m >= 1 && m <= 12), `${file}: months are 1-12`);
  ok(cols.offenses.every((v) => v >= 0), `${file}: no row has a negative count`);
  if (file === 'tract_facts.json') ok(totals[file] === summaryTotal, `${file}: total ${totals[file]} equals tract_summary total ${summaryTotal}`);
  else console.log(`INFO  ${file}: total ${totals[file]} (differs from tract total ${summaryTotal}: each level is geocoded separately)`);

  if (file === 'tract_facts.json') {
    const per = new Map();
    cols[keyCol].forEach((k, i) => per.set(k, (per.get(k) ?? 0) + cols.offenses[i]));
    const bad = Object.entries(summary).filter(([g, s]) => (per.get(g) ?? 0) !== s.offenses);
    ok(bad.length === 0 && per.size === Object.keys(summary).length, `tract_facts: per-tract sums match tract_summary for all ${per.size} tracts`);
    const byMonth = new Array(12).fill(0);
    cols.month.forEach((m, i) => { byMonth[m - 1] += cols.offenses[i]; });
    ok(sum(byMonth) === summaryTotal, 'tract_facts: month totals add up to the summary total');
  }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);

import { median } from "./util.js";

export async function loadData() {
  const [rowsRes, answersRes] = await Promise.all([fetch("data/site_rows.json"), fetch("data/site_answers.json")]);
  if (!rowsRes.ok || !answersRes.ok) throw new Error("data files did not load");
  const file = await rowsRes.json();
  const answers = await answersRes.json();
  const r = file.rows;
  const n = r.p.length;
  const { price_min, price_max, sqft_min } = answers.rules;
  const valid = new Uint8Array(n);
  const ppsf = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    valid[i] = r.p[i] >= price_min && r.p[i] <= price_max ? 1 : 0;
    ppsf[i] = r.s[i] !== null && r.s[i] >= sqft_min ? r.p[i] / r.s[i] : NaN;
  }
  const years = [...new Set(r.y.filter(y => y !== null))].sort();
  return { r, n, valid, ppsf, years, cities: file.cities, campuses: file.campuses, answers, rules: answers.rules };
}

export function locationKey(data, loc) {
  if (loc.kind === "city") return "c:" + data.cities[loc.index].name;
  if (loc.kind === "campus") return "u:" + data.campuses[loc.index].short;
  return "all";
}

export function parseLocation(data, key) {
  if (key && key.startsWith("c:")) {
    const index = data.cities.findIndex(c => c.name === key.slice(2));
    if (index >= 0) return { kind: "city", index };
  }
  if (key && key.startsWith("u:")) {
    const index = data.campuses.findIndex(c => c.short === key.slice(2));
    if (index >= 0) return { kind: "campus", index };
  }
  return { kind: "all", index: -1 };
}

export function locationName(data, loc) {
  if (loc.kind === "city") return data.cities[loc.index].name;
  if (loc.kind === "campus") return data.campuses[loc.index].name;
  return "All 11 campus areas";
}

function featureOk(value, want) {
  if (want === "any") return true;
  if (want === "unknown") return value === null;
  return value === (want === "yes" ? 1 : 0);
}

export function inLocation(data, i, loc) {
  if (loc.kind === "city") return data.r.c[i] === loc.index;
  if (loc.kind === "campus") return data.r.u[i] === loc.index;
  return true;
}

export function filterRows(data, f, opts = {}) {
  const { r, n, valid } = data;
  const out = [];
  const beds = f.beds === "any" ? null : f.beds;
  const year = f.year === "all" ? null : Number(f.year);
  for (let i = 0; i < n; i++) {
    if (!valid[i]) continue;
    if (!opts.skipLocation && !inLocation(data, i, f.loc)) continue;
    if (year !== null && r.y[i] !== year) continue;
    if (beds !== null && (beds === "6+" ? r.b[i] < 6 : r.b[i] !== Number(beds))) continue;
    if (r.p[i] < f.pmin || r.p[i] > f.pmax) continue;
    if (r.mi[i] < f.dmin || r.mi[i] > f.dmax) continue;
    if (!featureOk(r.g[i], f.garage) || !featureOk(r.bs[i], f.basement) || !featureOk(r.fp[i], f.fireplace)) continue;
    out.push(i);
  }
  return out;
}

export function summarize(data, idx) {
  const { r, ppsf } = data;
  const prices = [];
  const perSqft = [];
  const dom = [];
  const dist = [];
  for (const i of idx) {
    prices.push(r.p[i]);
    if (!Number.isNaN(ppsf[i])) perSqft.push(ppsf[i]);
    if (r.d[i] !== null) dom.push(r.d[i]);
    dist.push(r.mi[i]);
  }
  return {
    sales: idx.length,
    median_price: median(prices),
    median_ppsf: median(perSqft),
    median_dom: median(dom),
    dom_sales: dom.length,
    median_miles: median(dist),
  };
}

export function groupSummaries(data, idx, by) {
  const key = by === "city" ? data.r.c : data.r.u;
  const list = by === "city" ? data.cities : data.campuses;
  const buckets = list.map(() => []);
  for (const i of idx) buckets[key[i]].push(i);
  return list.map((item, k) => ({ index: k, name: item.name, item, ...summarize(data, buckets[k]) }));
}

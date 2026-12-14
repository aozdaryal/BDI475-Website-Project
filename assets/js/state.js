import { parseLocation, locationKey } from "./data.js";

export const DISTANCE_MAX = 16;

export function defaults(data) {
  const champaign = data.cities.findIndex(c => c.name === "Champaign, IL");
  const illinois = data.campuses.findIndex(c => c.short === "Illinois");
  return {
    f: {
      loc: { kind: "all", index: -1 },
      year: "all",
      beds: "any",
      pmin: data.rules.price_min,
      pmax: data.rules.price_max,
      dmin: 0,
      dmax: DISTANCE_MAX,
      garage: "any",
      basement: "any",
      fireplace: "any",
    },
    compare: { a: { kind: "campus", index: illinois }, b: { kind: "campus", index: data.campuses.findIndex(c => c.short === "Purdue") } },
    table: { group: "city", sort: "median_price", dir: "desc" },
    q7: { beds: 3 },
    q8: { min: 200000, max: 400000 },
    q9: { city: champaign, year: 2025 },
    q10: { campus: illinois, budget: 400000, beds: 3 },
  };
}

function numberParam(p, key, fallback) {
  if (!p.has(key)) return fallback;
  const v = Number(p.get(key));
  return Number.isFinite(v) ? v : fallback;
}

function choice(p, key, options, fallback) {
  const v = p.get(key);
  return options.includes(v) ? v : fallback;
}

export function readUrl(data) {
  const s = defaults(data);
  const p = new URLSearchParams(location.search);
  const features = ["any", "yes", "no", "unknown"];
  s.f.loc = parseLocation(data, p.get("loc"));
  s.f.year = choice(p, "year", data.years.map(String), "all");
  s.f.beds = choice(p, "beds", ["1", "2", "3", "4", "5", "6+"], "any");
  s.f.pmin = numberParam(p, "pmin", s.f.pmin);
  s.f.pmax = numberParam(p, "pmax", s.f.pmax);
  s.f.dmin = numberParam(p, "dmin", s.f.dmin);
  s.f.dmax = numberParam(p, "dmax", s.f.dmax);
  s.f.garage = choice(p, "garage", features, "any");
  s.f.basement = choice(p, "basement", features, "any");
  s.f.fireplace = choice(p, "fireplace", features, "any");
  if (p.has("a")) s.compare.a = parseLocation(data, p.get("a"));
  if (p.has("b")) s.compare.b = parseLocation(data, p.get("b"));
  s.table.group = choice(p, "group", ["city", "campus"], "city");
  s.table.sort = choice(p, "sort", ["name", "sales", "median_price", "median_ppsf", "median_dom", "median_miles"], "median_price");
  s.table.dir = choice(p, "dir", ["asc", "desc"], "desc");
  s.q7.beds = numberParam(p, "q7beds", s.q7.beds);
  s.q8.min = numberParam(p, "q8min", s.q8.min);
  s.q8.max = numberParam(p, "q8max", s.q8.max);
  const q9city = data.cities.findIndex(c => c.name === p.get("q9city"));
  if (q9city >= 0) s.q9.city = q9city;
  s.q9.year = numberParam(p, "q9year", s.q9.year);
  const q10campus = data.campuses.findIndex(c => c.short === p.get("q10campus"));
  if (q10campus >= 0) s.q10.campus = q10campus;
  s.q10.budget = numberParam(p, "q10budget", s.q10.budget);
  s.q10.beds = numberParam(p, "q10beds", s.q10.beds);
  return s;
}

export function writeUrl(data, s) {
  const d = defaults(data);
  const p = new URLSearchParams();
  const put = (key, value, fallback) => { if (String(value) !== String(fallback)) p.set(key, value); };
  put("loc", locationKey(data, s.f.loc), "all");
  put("year", s.f.year, "all");
  put("beds", s.f.beds, "any");
  put("pmin", s.f.pmin, d.f.pmin);
  put("pmax", s.f.pmax, d.f.pmax);
  put("dmin", s.f.dmin, d.f.dmin);
  put("dmax", s.f.dmax, d.f.dmax);
  put("garage", s.f.garage, "any");
  put("basement", s.f.basement, "any");
  put("fireplace", s.f.fireplace, "any");
  put("a", locationKey(data, s.compare.a), locationKey(data, d.compare.a));
  put("b", locationKey(data, s.compare.b), locationKey(data, d.compare.b));
  put("group", s.table.group, d.table.group);
  put("sort", s.table.sort, d.table.sort);
  put("dir", s.table.dir, d.table.dir);
  put("q7beds", s.q7.beds, d.q7.beds);
  put("q8min", s.q8.min, d.q8.min);
  put("q8max", s.q8.max, d.q8.max);
  put("q9city", data.cities[s.q9.city].name, data.cities[d.q9.city].name);
  put("q9year", s.q9.year, d.q9.year);
  put("q10campus", data.campuses[s.q10.campus].short, data.campuses[d.q10.campus].short);
  put("q10budget", s.q10.budget, d.q10.budget);
  put("q10beds", s.q10.beds, d.q10.beds);
  const query = p.toString();
  history.replaceState(null, "", query ? "?" + query + location.hash : location.pathname + location.hash);
}

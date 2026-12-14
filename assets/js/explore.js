import { filterRows, summarize, groupSummaries, locationKey, parseLocation, locationName } from "./data.js";
import { money, moneyShort, num, pct, days, miles, milesNum, esc, el, parseAmount, formatAmount } from "./util.js";
import { draw, baseOptions, theme } from "./charts.js";
import { DISTANCE_MAX } from "./state.js";

let map = null;
let states = null;
let labels = null;
let markers = [];

const SORT_ICON = {
  none: '<svg class="sort-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6l3-3 3 3M5 10l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  asc: '<svg class="sort-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  desc: '<svg class="sort-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function locationOptions(data, includeAll) {
  const campuses = data.campuses.map((c, i) => `<option value="${esc(locationKey(data, { kind: "campus", index: i }))}">${esc(c.name)}</option>`).join("");
  const cities = data.cities.map((c, i) => `<option value="${esc(locationKey(data, { kind: "city", index: i }))}">${esc(c.name)}</option>`).join("");
  return (includeAll ? '<option value="all">All 11 campus areas</option>' : "") +
    `<optgroup label="Campus areas">${campuses}</optgroup><optgroup label="Cities">${cities}</optgroup>`;
}

export function initExplore(data, s, onChange) {
  el("f-loc").innerHTML = locationOptions(data, true);
  el("cmp-a").innerHTML = locationOptions(data, false);
  el("cmp-b").innerHTML = locationOptions(data, false);
  el("f-year").innerHTML = '<option value="all">All years</option>' + data.years.map(y => `<option value="${y}">${y}</option>`).join("");
  el("f-pmin").min = el("f-pmax").min = 0;
  ["f-dmin-range", "f-dmax-range"].forEach(id => { el(id).max = DISTANCE_MAX; });
  ["f-dmin", "f-dmax"].forEach(id => { el(id).max = DISTANCE_MAX; });

  el("f-loc").addEventListener("change", e => { s.f.loc = parseLocation(data, e.target.value); onChange("loc"); });
  el("f-year").addEventListener("change", e => { s.f.year = e.target.value; onChange(); });
  el("f-beds").addEventListener("change", e => { s.f.beds = e.target.value; onChange(); });

  const priceInput = (id, key, fallback) => el(id).addEventListener("change", e => {
    const v = parseAmount(e.target.value);
    s.f[key] = v === null || Number.isNaN(v) ? fallback() : v;
    e.target.value = formatAmount(s.f[key]);
    onChange();
  });
  priceInput("f-pmin", "pmin", () => data.rules.price_min);
  priceInput("f-pmax", "pmax", () => data.rules.price_max);

  const setDistance = (which, value, source) => {
    let v = Math.round(Math.min(DISTANCE_MAX, Math.max(0, value)) * 10) / 10;
    if (which === "dmin") v = Math.min(v, s.f.dmax);
    else v = Math.max(v, s.f.dmin);
    s.f[which] = v;
    syncDistance(s);
    onChange(source === "range" ? "range" : undefined);
  };
  el("f-dmin-range").addEventListener("input", e => setDistance("dmin", Number(e.target.value), "range"));
  el("f-dmax-range").addEventListener("input", e => setDistance("dmax", Number(e.target.value), "range"));
  el("f-dmin").addEventListener("change", e => setDistance("dmin", Number.isFinite(parseFloat(e.target.value)) ? parseFloat(e.target.value) : 0));
  el("f-dmax").addEventListener("change", e => setDistance("dmax", Number.isFinite(parseFloat(e.target.value)) ? parseFloat(e.target.value) : DISTANCE_MAX));

  ["garage", "basement", "fireplace"].forEach(name => {
    document.querySelectorAll(`input[name="${name}"]`).forEach(r => r.addEventListener("change", e => { s.f[name] = e.target.value; onChange(); }));
  });

  el("cmp-a").addEventListener("change", e => { s.compare.a = parseLocation(data, e.target.value); onChange("compare"); });
  el("cmp-b").addEventListener("change", e => { s.compare.b = parseLocation(data, e.target.value); onChange("compare"); });

  document.querySelectorAll("[data-group]").forEach(b => b.addEventListener("click", () => {
    s.table.group = b.dataset.group;
    onChange("table");
  }));
  el("results-table").addEventListener("click", e => {
    const head = e.target.closest("button[data-sort]");
    if (head) {
      const key = head.dataset.sort;
      s.table.dir = s.table.sort === key ? (s.table.dir === "asc" ? "desc" : "asc") : key === "name" ? "asc" : "desc";
      s.table.sort = key;
      onChange("table");
      return;
    }
    const row = e.target.closest("tr[data-loc]");
    if (row) { s.f.loc = parseLocation(data, row.dataset.loc); onChange("loc"); }
  });

  initMap(data, s, onChange);
}

function syncDistance(s) {
  el("f-dmin-range").value = s.f.dmin;
  el("f-dmax-range").value = s.f.dmax;
  el("f-dmin").value = s.f.dmin;
  el("f-dmax").value = s.f.dmax;
  const lo = (s.f.dmin / DISTANCE_MAX) * 100;
  const hi = (s.f.dmax / DISTANCE_MAX) * 100;
  el("f-distance").style.setProperty("--lo", lo + "%");
  el("f-distance").style.setProperty("--hi", hi + "%");
  el("f-dmin-range").style.zIndex = s.f.dmin > DISTANCE_MAX * 0.9 ? 3 : 1;
}

export function syncControls(data, s) {
  el("f-loc").value = locationKey(data, s.f.loc);
  el("f-year").value = s.f.year;
  el("f-beds").value = s.f.beds;
  el("f-pmin").value = formatAmount(s.f.pmin);
  el("f-pmax").value = formatAmount(s.f.pmax);
  syncDistance(s);
  ["garage", "basement", "fireplace"].forEach(name => {
    const r = document.querySelector(`input[name="${name}"][value="${s.f[name]}"]`);
    if (r) r.checked = true;
  });
  el("cmp-a").value = locationKey(data, s.compare.a);
  el("cmp-b").value = locationKey(data, s.compare.b);
}

export function renderExplore(data, s, reason) {
  const idx = filterRows(data, s.f);
  const sum = summarize(data, idx);
  const empty = idx.length === 0;
  el("explore-empty").hidden = !empty;
  el("explore-scope").textContent = locationName(data, s.f.loc);

  el("k-sales").textContent = num(sum.sales);
  el("k-price").textContent = money(sum.median_price);
  el("k-ppsf").textContent = money(sum.median_ppsf);
  el("k-dom").textContent = sum.median_dom === null ? "—" : days(sum.median_dom);
  el("k-dom-sub").textContent = empty ? "No sales" : `${num(sum.dom_sales)} sales with both dates`;
  el("k-miles").textContent = miles(sum.median_miles);

  drawHistogram(data, idx);
  renderCompare(data, s);
  renderTable(data, s);
  updateMap(data, s, reason === "loc");
}

function drawHistogram(data, idx) {
  const step = 50000;
  const top = 1500000;
  const bins = new Array(top / step + 1).fill(0);
  for (const i of idx) bins[Math.min(bins.length - 1, Math.floor(data.r.p[i] / step))]++;
  const labels = bins.map((b, i) => i === bins.length - 1 ? moneyShort(top) + "+" : moneyShort(i * step));
  draw("explore-hist", t => {
    const o = baseOptions(t, { format: v => num(v), integer: true, valueTitle: "Number of sales", categoryTitle: "Sale price" });
    o.datasets = { bar: { categoryPercentage: 1, barPercentage: 0.9 } };
    o.scales.x.ticks.autoSkip = false;
    o.scales.x.ticks.maxRotation = 0;
    const every = window.innerWidth < 640 ? 10 : 6;
    o.scales.x.ticks.callback = function (v, i) { return i % every === 0 || i === bins.length - 1 ? this.getLabelForValue(v) : ""; };
    o.plugins.tooltip.callbacks = {
      title: items => { const i = items[0].dataIndex; return i === bins.length - 1 ? `${money(top)} or more` : `${money(i * step)} to ${money(i * step + step - 1)}`; },
      label: ctx => `Sales: ${num(ctx.raw)}`,
    };
    o.plugins.emptyMessage = { text: idx.length ? "" : "No sales match these filters" };
    return { type: "bar", data: { labels, datasets: [{ data: bins, backgroundColor: t.mark, borderRadius: 3, borderSkipped: "start" }] }, options: o };
  });
}

function renderCompare(data, s) {
  const base = { ...s.f, loc: { kind: "all", index: -1 } };
  const sides = [s.compare.a, s.compare.b].map(loc => {
    const idx = filterRows(data, { ...base, loc });
    return { loc, name: locationName(data, loc), ...summarize(data, idx) };
  });
  const metrics = [
    ["Median sale price", "median_price", money],
    ["Sales", "sales", v => num(v)],
    ["Median price per sq ft", "median_ppsf", money],
    ["Median days on market", "median_dom", days],
    ["Median distance to campus", "median_miles", miles],
  ];
  const [a, b] = sides;
  const rows = metrics.map(([label, key, fmt]) => {
    const va = a[key];
    const vb = b[key];
    const max = Math.max(va || 0, vb || 0) || 1;
    const bar = v => `<span class="cmp-bar" style="--w:${v === null ? 0 : (v / max) * 100}%"></span>`;
    return `<div class="cmp-row"><div class="cmp-label">${label}</div>
      <div class="cmp-cell"><span class="cmp-value">${fmt(va)}</span>${bar(va)}</div>
      <div class="cmp-cell"><span class="cmp-value">${fmt(vb)}</span>${bar(vb)}</div></div>`;
  }).join("");
  const diff = a.median_price && b.median_price ? `${esc(a.name)}'s median sale price is ${pct(Math.abs(a.median_price / b.median_price - 1))} ${a.median_price >= b.median_price ? "higher" : "lower"} than ${esc(b.name)}'s.` : "One side has no sales under these filters.";
  el("cmp-grid").innerHTML = `<div class="cmp-row cmp-head"><div></div><div class="cmp-name cmp-a">${esc(a.name)}</div><div class="cmp-name cmp-b">${esc(b.name)}</div></div>${rows}`;
  el("cmp-summary").textContent = diff;
}

const COLUMNS = [
  { key: "name", label: "Market", fmt: r => esc(r.name) },
  { key: "sales", label: "Sales", fmt: r => num(r.sales) },
  { key: "median_price", label: "Median price", fmt: r => money(r.median_price) },
  { key: "median_ppsf", label: "Price per sq ft", fmt: r => money(r.median_ppsf) },
  { key: "median_dom", label: "Days on market", fmt: r => r.median_dom === null ? "—" : num(r.median_dom, 1) },
  { key: "median_miles", label: "Miles to campus", fmt: r => milesNum(r.median_miles) },
];

function renderTable(data, s) {
  const idx = filterRows(data, s.f, { skipLocation: true });
  const rows = groupSummaries(data, idx, s.table.group);
  const { sort, dir } = s.table;
  const sign = dir === "asc" ? 1 : -1;
  rows.sort((x, y) => {
    const a = x[sort];
    const b = y[sort];
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return (typeof a === "string" ? a.localeCompare(b) : a - b) * sign;
  });
  document.querySelectorAll("[data-group]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.group === s.table.group)));
  const kind = s.table.group === "city" ? "city" : "campus";
  const head = COLUMNS.map((c, i) => {
    const active = c.key === sort;
    const aria = active ? (dir === "asc" ? "ascending" : "descending") : "none";
    const label = i === 0 ? (kind === "city" ? "City" : "Campus area") : c.label;
    return `<th scope="col" aria-sort="${aria}" class="${i ? "num" : ""}"><button type="button" data-sort="${c.key}">${label}${SORT_ICON[active ? dir : "none"]}</button></th>`;
  }).join("");
  const body = rows.map(r => {
    const loc = { kind, index: r.index };
    const selected = (s.f.loc.kind === kind && s.f.loc.index === r.index) || (kind === "city" && s.f.loc.kind === "campus" && data.cities[r.index].campus === s.f.loc.index);
    const cells = COLUMNS.map((c, i) => i === 0 ? `<th scope="row">${c.fmt(r)}</th>` : `<td class="num" data-label="${c.label}">${c.fmt(r)}</td>`).join("");
    return `<tr data-loc="${esc(locationKey(data, loc))}" class="${selected ? "is-selected" : ""}${r.sales ? "" : " is-empty"}" tabindex="0">${cells}</tr>`;
  }).join("");
  el("results-table").innerHTML = `<table class="data-table results"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function initMap(data, s, onChange) {
  map = L.map("map", { scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 3, maxZoom: 12, attributionControl: true });
  map.createPane("states").style.zIndex = 350;
  map.fitBounds(L.latLngBounds(data.cities.map(c => [c.lat, c.lon])), { padding: [30, 30] });
  map.attributionControl.addAttribution("State outlines: US Census Bureau, via us-atlas");
  fetch("assets/geo/us-states.json")
    .then(r => r.json())
    .then(geo => { states = L.geoJSON(geo, { pane: "states", interactive: false }).addTo(map); restyleMap(); })
    .catch(() => {});
  labels = L.layerGroup(data.cities.map(c => L.marker([c.lat, c.lon], {
    icon: L.divIcon({ className: "city-label", html: `<span>${esc(c.name)}</span>`, iconSize: null }),
    interactive: false,
    keyboard: false,
  }))).addTo(map);
  const showLabels = () => el("map").classList.toggle("show-labels", map.getZoom() >= 7);
  map.on("zoomend", showLabels);
  showLabels();
  markers = data.cities.map((c, i) => {
    const m = L.circleMarker([c.lat, c.lon], { radius: 6, weight: 2 }).addTo(map);
    m.on("click", () => {
      const same = s.f.loc.kind === "city" && s.f.loc.index === i;
      s.f.loc = same ? { kind: "all", index: -1 } : { kind: "city", index: i };
      onChange("loc");
    });
    return m;
  });
  el("map-reset").addEventListener("click", () => { s.f.loc = { kind: "all", index: -1 }; onChange("loc"); });
}

export function restyleMap() {
  if (!states) return;
  const css = getComputedStyle(document.documentElement);
  states.setStyle({
    color: css.getPropertyValue("--map-border").trim(),
    weight: 1,
    fillColor: css.getPropertyValue("--map-land").trim(),
    fillOpacity: 1,
  });
}

function updateMap(data, s, refit) {
  const t = theme();
  const idx = filterRows(data, s.f, { skipLocation: true });
  const counts = new Array(data.cities.length).fill(0);
  const prices = data.cities.map(() => []);
  for (const i of idx) { counts[data.r.c[i]]++; prices[data.r.c[i]].push(data.r.p[i]); }
  const maxCount = Math.max(1, ...counts);
  markers.forEach((m, i) => {
    const c = data.cities[i];
    const selected = (s.f.loc.kind === "city" && s.f.loc.index === i) || (s.f.loc.kind === "campus" && s.f.loc.index === c.campus);
    const sorted = prices[i].sort((x, y) => x - y);
    const med = sorted.length ? (sorted.length % 2 ? sorted[sorted.length >> 1] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : null;
    m.setStyle({ radius: 5 + 13 * Math.sqrt(counts[i] / maxCount), color: t.surface, fillColor: selected ? t.accent : t.mark, fillOpacity: selected ? 0.95 : 0.75 });
    m.bindTooltip(`<strong>${esc(c.name)}</strong><br>${esc(data.campuses[c.campus].short)} campus area<br>${num(counts[i])} sales · median ${money(med)}`, { direction: "top", offset: [0, -6] });
    if (selected) m.bringToFront();
  });
  if (refit) {
    let pts = data.cities;
    if (s.f.loc.kind === "city") pts = [data.cities[s.f.loc.index]];
    if (s.f.loc.kind === "campus") pts = data.cities.filter(c => c.campus === s.f.loc.index);
    if (pts.length === 1) map.setView([pts[0].lat, pts[0].lon], 11);
    else map.fitBounds(L.latLngBounds(pts.map(c => [c.lat, c.lon])), { padding: [30, 30], maxZoom: 11 });
  }
  el("map-reset").hidden = s.f.loc.kind === "all";
}

export function invalidateMap() {
  if (map) map.invalidateSize();
}

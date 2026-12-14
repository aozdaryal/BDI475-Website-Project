import { median, ties, money, moneyShort, num, pct, days, miles, listJoin, esc, el, table, parseAmount } from "./util.js";
import { draw, baseOptions, isNarrow } from "./charts.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = MONTHS.map(m => m.slice(0, 3));

function short(data, campus) {
  const c = data.campuses.find(x => x.name === campus);
  return c ? c.short : campus;
}

function heightFor(count, per = 26, extra = 60) {
  return count * per + extra;
}

function sizeBox(id, count) {
  el(id).parentElement.style.height = heightFor(count) + "px";
}

function hbar(id, labels, values, colors, opts) {
  sizeBox(id, labels.length);
  const narrow = isNarrow();
  const label = narrow && opts.shortLabel ? opts.shortLabel : opts.label;
  draw(id, t => {
    const o = baseOptions(t, { horizontal: true, format: opts.tick, valueTitle: opts.valueTitle, categoryTitle: opts.categoryTitle, zero: opts.zero, padding: { right: narrow ? Math.min(52, opts.labelRoom || 80) : opts.labelRoom || 80, left: opts.leftRoom || 0 } });
    o.plugins.valueLabels = { format: label };
    o.plugins.tooltip.callbacks = { title: items => opts.tipTitle ? opts.tipTitle(items[0].dataIndex) : labels[items[0].dataIndex], label: ctx => opts.tip(ctx.dataIndex) };
    if (opts.min !== undefined) o.scales.x.min = opts.min;
    if (opts.max !== undefined) o.scales.x.max = opts.max;
    return {
      type: "bar",
      data: { labels, datasets: [{ data: values, backgroundColor: colors(t), borderRadius: 4, borderSkipped: "start", maxBarThickness: 18, categoryPercentage: 0.8 }] },
      options: o,
    };
  });
}

export function renderStatic(data) {
  const a = data.answers;
  q1(data, a.q1);
  q2(data, a.q2);
  q3(data, a.q3);
  q4(data, a.q4);
  q5(data, a.q5);
  q6(data, a.q6);
}

function q1(data, q) {
  const rows = q.rows;
  const win = rows.filter(r => q.answer.includes(r.city));
  const next = rows.filter(r => !q.answer.includes(r.city))[0];
  const lowest = rows[rows.length - 1];
  el("q1-answer").innerHTML = `<strong>${esc(listJoin(win.map(r => r.city)))}</strong> ${win.length > 1 ? "tie for" : "has"} the highest median sale price, <strong>${money(win[0].median)}</strong> across ${num(win[0].sales)} sales. ` +
    `${esc(next.city)} is next at ${money(next.median)}, and ${esc(lowest.city)} is lowest at ${money(lowest.median)}.`;
  hbar("q1-chart", rows.map(r => r.city), rows.map(r => r.median), t => rows.map(r => q.answer.includes(r.city) ? t.accent : t.muted), {
    tick: v => moneyShort(v), valueTitle: "Median sale price", categoryTitle: "City", label: v => money(v), shortLabel: v => moneyShort(v), labelRoom: 70,
    tip: i => [`Median sale price: ${money(rows[i].median)}`, `Sales: ${num(rows[i].sales)}`],
  });
  el("q1-table").innerHTML = table(["City", "Median sale price", "Sales"], rows.map(r => ({ highlight: q.answer.includes(r.city), cells: [esc(r.city), money(r.median), num(r.sales)] })));
}

function q2(data, q) {
  const rows = q.rows;
  const top = rows.filter(r => q.answer.includes(r.city));
  const c = q.cause;
  el("q2-answer").innerHTML = `Using all rows, <strong>${esc(listJoin(top.map(r => r.city)))}</strong> has the largest gap: its mean sale price, <strong>${money(top[0].mean)}</strong>, is <strong>${pct(top[0].gap)}</strong> above its median of <strong>${money(top[0].median)}</strong>. ` +
    `The cause is a long upper tail. One sale of ${money(c.largest_sale)}, the most expensive in the whole dataset and more than 8 times the next-highest ${esc(c.city)} sale (${money(c.second_largest_sale)}), lifts the mean by ${money(top[0].mean - c.mean_without_largest)} on its own, and ${num(c.sales_over_1m - (c.largest_sale >= 1e6 ? 1 : 0))} other sales of $1 million or more pull it further. The median ignores both: without that one sale the gap is still ${pct(c.gap_without_largest)}.`;
  const labels = rows.map(r => r.city);
  sizeBox("q2-chart", rows.length);
  draw("q2-chart", t => {
    const o = baseOptions(t, { horizontal: true, format: v => moneyShort(v), valueTitle: "Sale price, all rows", categoryTitle: "City", zero: false, padding: { right: isNarrow() ? 44 : 56 } });
    o.plugins.legend.display = true;
    o.plugins.legend.labels.generateLabels = () => [
      { text: "Median", fillStyle: t.text2, strokeStyle: t.text2, pointStyle: "circle", fontColor: t.text2, datasetIndex: 1 },
      { text: "Mean", fillStyle: t.mark, strokeStyle: t.mark, pointStyle: "rectRot", fontColor: t.text2, datasetIndex: 2 },
      { text: "Mean, largest gap", fillStyle: t.accent, strokeStyle: t.accent, pointStyle: "rectRot", fontColor: t.text2, datasetIndex: 2 },
    ];
    o.plugins.legend.onClick = () => {};
    o.plugins.legend.position = "top";
    o.plugins.legend.align = "start";
    o.plugins.legend.labels.filter = item => item.datasetIndex > 0;
    o.plugins.valueLabels = { dataset: 0, offset: 14, format: (v, i) => pct(rows[i].gap) };
    o.plugins.tooltip.callbacks = {
      title: items => labels[items[0].dataIndex],
      label: ctx => {
        const r = rows[ctx.dataIndex];
        return [`Mean: ${money(r.mean)}`, `Median: ${money(r.median)}`, `Gap: ${pct(r.gap)} of the median`, `Sales: ${num(r.sales)}`];
      },
    };
    o.scales.x.min = 200000;
    o.interaction = { mode: "index", intersect: false, axis: "y" };
    return {
      type: "bar",
      data: {
        labels,
        datasets: [
          { type: "bar", data: rows.map(r => [r.median, r.mean]), backgroundColor: rows.map(r => q.answer.includes(r.city) ? t.accent : t.muted), barThickness: 4, borderSkipped: false, order: 3 },
          { type: "scatter", label: "Median", data: rows.map((r, i) => ({ x: r.median, y: labels[i] })), backgroundColor: t.text2, pointRadius: 5, pointHoverRadius: 6, borderColor: t.surface, borderWidth: 2, order: 1 },
          { type: "scatter", label: "Mean", data: rows.map((r, i) => ({ x: r.mean, y: labels[i] })), backgroundColor: rows.map(r => q.answer.includes(r.city) ? t.accent : t.mark), pointRadius: 6, pointHoverRadius: 7, pointStyle: "rectRot", borderColor: t.surface, borderWidth: 2, order: 2 },
        ],
      },
      options: o,
    };
  });
  el("q2-table").innerHTML = table(["City", "Mean", "Median", "Gap", "Sales"], rows.map(r => ({ highlight: q.answer.includes(r.city), cells: [esc(r.city), money(r.mean), money(r.median), pct(r.gap), num(r.sales)] })));
}

function q3(data, q) {
  const rows = q.rows;
  const moved = rows.filter(r => r.moved !== 0).sort((x, y) => Math.abs(y.moved) - Math.abs(x.moved));
  const phrase = r => `${esc(r.city)} ${r.moved > 0 ? "rises" : "falls"} ${Math.abs(r.moved)} ${Math.abs(r.moved) === 1 ? "place" : "places"} (from ${ordinal(r.rank_all)} to ${ordinal(r.rank_valid)})`;
  el("q3-answer").innerHTML = moved.length
    ? `<strong>${moved.length} ${moved.length === 1 ? "city changes" : "cities change"} rank</strong> when the price rule is applied: ${listJoin(moved.map(r => `<strong>${phrase(r)}</strong>`))}. The other ${rows.length - moved.length} cities keep their place. ` +
      `Athens falls because removing its $81.5 million sale cuts its mean from ${money(rows.find(r => r.city === "Athens, GA").mean_all)} to ${money(rows.find(r => r.city === "Athens, GA").mean_valid)}.`
    : "No city changes rank.";
  const n = rows.length;
  const narrow = window.innerWidth < 640;
  el("q3-chart").parentElement.style.height = heightFor(n, 24, 70) + "px";
  draw("q3-chart", t => {
    const o = baseOptions(t, { zero: false, padding: { left: narrow ? 28 : 150, right: narrow ? 130 : 150, top: 8, bottom: 8 } });
    o.scales.y.reverse = true;
    o.scales.y.min = 0.5;
    o.scales.y.max = n + 0.5;
    o.scales.y.display = false;
    o.scales.x.offset = false;
    o.scales.x.ticks.font = { family: t.font, size: 12, weight: 600 };
    o.scales.x.border = { display: false };
    o.plugins.slopeLabels = {
      left: rows.map(r => narrow ? String(r.rank_all) : `${r.city}  ${r.rank_all}`),
      right: rows.map(r => `${r.rank_valid}  ${r.city}`),
      strong: rows.map(r => r.moved !== 0),
    };
    o.interaction = { mode: "nearest", intersect: true };
    o.plugins.tooltip.callbacks = {
      title: items => rows[items[0].datasetIndex].city,
      label: ctx => {
        const r = rows[ctx.datasetIndex];
        return ctx.dataIndex === 0 ? `All rows: rank ${r.rank_all}, mean ${money(r.mean_all)}` : `Valid prices: rank ${r.rank_valid}, mean ${money(r.mean_valid)}`;
      },
    };
    return {
      type: "line",
      data: {
        labels: ["Mean, all rows", "Mean, valid prices"],
        datasets: rows.map(r => {
          const strong = r.moved !== 0;
          const color = strong ? t.accent : t.muted;
          return { data: [r.rank_all, r.rank_valid], borderColor: color, backgroundColor: color, borderWidth: strong ? 3 : 1.5, pointRadius: strong ? 5 : 3, pointBorderColor: t.surface, pointBorderWidth: 1.5, order: strong ? 0 : 1 };
        }),
      },
      options: o,
    };
  });
  el("q3-table").innerHTML = table(["City", "Mean, all rows", "Rank", "Mean, valid prices", "Rank", "Change"], rows.map(r => ({
    highlight: r.moved !== 0,
    cells: [esc(r.city), money(r.mean_all), r.rank_all, money(r.mean_valid), r.rank_valid, r.moved === 0 ? "—" : (r.moved > 0 ? "up " : "down ") + Math.abs(r.moved)],
  })));
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function q4(data, q) {
  const rows = q.rows;
  const top = rows.filter(r => q.answer.includes(r.campus));
  const down = rows.filter(r => r.change < 0).sort((x, y) => x.change - y.change);
  el("q4-answer").innerHTML = `<strong>${esc(listJoin(top.map(r => r.campus)))}</strong> had the largest increase in median sale price from 2024 to 2025: <strong>${pct(top[0].change, 1, true)}</strong>, from ${money(top[0].median_2024)} to ${money(top[0].median_2025)}. ` +
    (down.length ? `${down.length === 1 ? "One campus area" : down.length + " campus areas"} had a decrease: ${listJoin(down.map(r => `<strong>${esc(r.campus)}</strong> (${pct(r.change, 1, true)}, ${money(r.median_2024)} to ${money(r.median_2025)})`))}.` : "No campus area had a decrease.");
  const low = Math.min(0, ...rows.map(r => r.change));
  hbar("q4-chart", rows.map(r => short(data, r.campus)), rows.map(r => r.change), t => rows.map(r => q.answer.includes(r.campus) ? t.accent : r.change < 0 ? t.negative : t.muted), {
    tick: v => pct(v, 0, true), valueTitle: "Change in median sale price, 2024 to 2025", categoryTitle: "Campus area", label: v => pct(v, 1, true), labelRoom: 56, zero: true,
    min: low < 0 ? Math.floor((low - 0.03) * 100) / 100 : 0,
    tipTitle: i => rows[i].campus,
    tip: i => [`2024 median: ${money(rows[i].median_2024)} (${num(rows[i].sales_2024)} sales)`, `2025 median: ${money(rows[i].median_2025)} (${num(rows[i].sales_2025)} sales)`, `Change: ${pct(rows[i].change, 2, true)}`],
  });
  el("q4-table").innerHTML = table(["Campus area", "2024 median", "2025 median", "Change"], rows.map(r => ({ highlight: q.answer.includes(r.campus) || r.change < 0, cells: [esc(r.campus), money(r.median_2024), money(r.median_2025), pct(r.change, 2, true)] })));
}

function q5(data, q) {
  const rows = q.rows;
  const slow = rows.filter(r => q.slowest.includes(r.campus));
  const fast = rows.filter(r => q.fastest.includes(r.campus));
  el("q5-answer").innerHTML = `<strong>${esc(listJoin(slow.map(r => r.campus)))}</strong> ${slow.length > 1 ? "are" : "is"} the slowest, with a median of <strong>${days(slow[0].median)}</strong> from listing to contract. ` +
    `The fastest ${fast.length > 1 ? `is a ${fast.length}-way tie at <strong>${days(fast[0].median)}</strong>: ` : `is `}<strong>${esc(listJoin(fast.map(r => r.campus)))}</strong>${fast.length > 1 ? "" : ` at <strong>${days(fast[0].median)}</strong>`}. ` +
    `Only the ${num(data.answers.counts.valid_with_dom)} sales with both a list date and a contract date are used.`;
  hbar("q5-chart", rows.map(r => short(data, r.campus)), rows.map(r => r.median), t => rows.map(r => q.slowest.includes(r.campus) ? t.accent : q.fastest.includes(r.campus) ? t.accent2 : t.muted), {
    tick: v => num(v), valueTitle: "Median days on market", categoryTitle: "Campus area", label: v => days(v), labelRoom: 64,
    tipTitle: i => rows[i].campus,
    tip: i => [`Median: ${days(rows[i].median)}`, `Sales with both dates: ${num(rows[i].sales)}`],
  });
  el("q5-table").innerHTML = table(["Campus area", "Median days on market", "Sales used"], rows.map(r => ({ highlight: q.slowest.includes(r.campus) || q.fastest.includes(r.campus), cells: [esc(r.campus), days(r.median), num(r.sales)] })));
}

function q6(data, q) {
  const rows = q.rows;
  const hi = rows.filter(r => q.highest.includes(r.campus));
  const lo = rows.filter(r => q.lowest.includes(r.campus));
  el("q6-answer").innerHTML = `<strong>${esc(listJoin(hi.map(r => r.campus)))}</strong> has the highest tax burden: annual property tax equal to <strong>${pct(hi[0].rate, 2)}</strong> of sale price (${money(hi[0].tax)} in tax on ${money(hi[0].price)} of sales). ` +
    `<strong>${esc(listJoin(lo.map(r => r.campus)))}</strong> has the lowest, <strong>${pct(lo[0].rate, 2)}</strong> (${money(lo[0].tax)} on ${money(lo[0].price)}). ` +
    `${num(q.excluded)} valid-price sales are left out because their tax is missing (${num(q.excluded_missing)}), zero, or 10% of the price or more.`;
  hbar("q6-chart", rows.map(r => short(data, r.campus)), rows.map(r => r.rate), t => rows.map(r => q.highest.includes(r.campus) ? t.accent : q.lowest.includes(r.campus) ? t.accent2 : t.muted), {
    tick: v => pct(v, 1), valueTitle: "Total annual tax ÷ total sale price", categoryTitle: "Campus area", label: v => pct(v, 2), labelRoom: 56,
    tipTitle: i => rows[i].campus,
    tip: i => [`Tax ÷ price: ${pct(rows[i].rate, 2)}`, `Total tax: ${money(rows[i].tax)}`, `Total sale price: ${money(rows[i].price)}`, `Sales: ${num(rows[i].sales)}`],
  });
  el("q6-table").innerHTML = table(["Campus area", "Total tax", "Total sale price", "Tax ÷ price", "Sales"], rows.map(r => ({ highlight: q.highest.includes(r.campus) || q.lowest.includes(r.campus), cells: [esc(r.campus), money(r.tax), money(r.price), pct(r.rate, 2), num(r.sales)] })));
}

export function computeQ7(data, beds) {
  const { r, n, valid } = data;
  const groups = data.cities.map(() => []);
  for (let i = 0; i < n; i++) if (valid[i] && r.b[i] === beds) groups[r.c[i]].push(r.p[i]);
  const rows = data.cities.map((c, k) => ({ city: c.name, median: median(groups[k]), sales: groups[k].length }));
  const withSales = rows.filter(x => x.sales > 0).sort((x, y) => x.median - y.median || x.city.localeCompare(y.city));
  return { rows: withSales, none: rows.filter(x => x.sales === 0).map(x => x.city), lowest: ties(withSales, "median", "min").map(x => x.city) };
}

export function computeQ8(data, lo, hi) {
  const { r, n, valid } = data;
  const groups = data.cities.map(() => []);
  for (let i = 0; i < n; i++) if (valid[i] && r.p[i] >= lo && r.p[i] <= hi && r.d[i] !== null) groups[r.c[i]].push(r.d[i]);
  const rows = data.cities.map((c, k) => ({ city: c.name, median: median(groups[k]), sales: groups[k].length }));
  const withSales = rows.filter(x => x.sales > 0).sort((x, y) => x.median - y.median || x.city.localeCompare(y.city));
  return { rows: withSales, none: rows.filter(x => x.sales === 0).map(x => x.city), shortest: ties(withSales, "median", "min").map(x => x.city) };
}

export function computeQ9(data, city, year) {
  const { r, n } = data;
  const counts = new Array(12).fill(0);
  for (let i = 0; i < n; i++) if (r.c[i] === city && r.y[i] === year) counts[r.m[i] - 1]++;
  const total = counts.reduce((x, y) => x + y, 0);
  const top = Math.max(...counts);
  return { counts, total, busiest: total ? counts.map((c, i) => c === top ? i : -1).filter(i => i >= 0) : [] };
}

export function computeQ10(data, campus, budget, beds) {
  const { r, n, valid } = data;
  const dist = [];
  for (let i = 0; i < n; i++) if (valid[i] && r.u[i] === campus && r.p[i] <= budget && r.b[i] >= beds) dist.push(r.mi[i]);
  return { sales: dist.length, median: median(dist), dist };
}

function scopeNote(data, lo, hi) {
  const { price_min, price_max } = data.rules;
  return lo < price_min || hi > price_max ? ` Prices outside ${money(price_min)} to ${money(price_max)} are never counted, so the range used is ${money(Math.max(lo, price_min))} to ${money(Math.min(hi, price_max))}.` : "";
}

function showError(prefix, text) {
  el(prefix + "-answer").innerHTML = `<span class="form-error">${esc(text)}</span>`;
  el(prefix + "-table").innerHTML = "";
}

function cityLabel(city) {
  return isNarrow() ? city.replace(/, [A-Z]{2}$/, "") : city;
}

function chartTitle(id, text) {
  el(id + "-chart-title").textContent = text;
}

export function renderQ7(data, s) {
  const beds = s.q7.beds;
  chartTitle("q7", Number.isInteger(beds) && beds >= 0 ? `Median sale price by city, homes with exactly ${num(beds)} ${beds === 1 ? "bedroom" : "bedrooms"}` : "Median sale price by city");
  if (!Number.isInteger(beds) || beds < 0) return showError("q7", "Enter a whole number of bedrooms, such as 3.");
  const res = computeQ7(data, beds);
  if (!res.rows.length) {
    el("q7-answer").innerHTML = `No city has a valid-price sale with exactly ${num(beds)} bedrooms. Try a number from 1 to 6.`;
  } else {
    const win = res.rows.filter(x => res.lowest.includes(x.city));
    el("q7-answer").innerHTML = `With exactly ${num(beds)} ${beds === 1 ? "bedroom" : "bedrooms"}, <strong>${esc(listJoin(win.map(x => x.city)))}</strong> ${win.length > 1 ? "tie for" : "has"} the lowest median sale price: <strong>${money(win[0].median)}</strong> (${win.length > 1 ? listJoin(win.map(x => num(x.sales))) + " sales" : num(win[0].sales) + (win[0].sales === 1 ? " sale" : " sales")}).` +
      (res.none.length ? ` No ${num(beds)}-bedroom sales in ${esc(listJoin(res.none))}.` : "");
  }
  hbar("q7-chart", res.rows.map(x => `${cityLabel(x.city)} (${num(x.sales)})`), res.rows.map(x => x.median), t => res.rows.map(x => res.lowest.includes(x.city) ? t.accent : t.muted), {
    tick: v => moneyShort(v), valueTitle: "Median sale price", categoryTitle: "City (number of sales)", label: v => money(v), shortLabel: v => moneyShort(v), labelRoom: 70,
    tipTitle: i => res.rows[i].city, tip: i => [`Median sale price: ${money(res.rows[i].median)}`, `Sales: ${num(res.rows[i].sales)}`],
  });
  el("q7-table").innerHTML = table(["City", "Median sale price", "Sales"], res.rows.map(x => ({ highlight: res.lowest.includes(x.city), cells: [esc(x.city), money(x.median), num(x.sales)] })));
}

export function renderQ8(data, s) {
  const { min, max } = s.q8;
  chartTitle("q8", Number.isFinite(min) && Number.isFinite(max) ? `Median days on market by city, sales from ${money(min)} to ${money(max)}` : "Median days on market by city");
  if (!Number.isFinite(min) || !Number.isFinite(max)) return showError("q8", "Enter a minimum and a maximum price.");
  if (min > max) return showError("q8", "The minimum price is higher than the maximum. Swap them to see results.");
  const lo = Math.max(min, data.rules.price_min);
  const hi = Math.min(max, data.rules.price_max);
  const res = lo <= hi ? computeQ8(data, lo, hi) : { rows: [], none: [], shortest: [] };
  if (!res.rows.length) {
    el("q8-answer").innerHTML = `No sales with both dates fall between ${money(min)} and ${money(max)}.` + scopeNote(data, min, max);
  } else {
    const win = res.rows.filter(x => res.shortest.includes(x.city));
    el("q8-answer").innerHTML = `For sales from ${money(min)} to ${money(max)}, <strong>${esc(listJoin(win.map(x => x.city)))}</strong> ${win.length > 1 ? "tie for" : "has"} the shortest median days on market: <strong>${days(win[0].median)}</strong> (${listJoin(win.map(x => num(x.sales)))} ${win.length === 1 && win[0].sales === 1 ? "sale" : "sales"} used${win.length > 1 ? ", in that order" : ""}).` +
      scopeNote(data, min, max) + (res.none.length ? ` No sales with both dates in this range in ${esc(listJoin(res.none))}.` : "");
  }
  hbar("q8-chart", res.rows.map(x => `${cityLabel(x.city)} (${num(x.sales)})`), res.rows.map(x => x.median), t => res.rows.map(x => res.shortest.includes(x.city) ? t.accent : t.muted), {
    tick: v => num(v), valueTitle: "Median days on market", categoryTitle: "City (sales used)", label: v => days(v), labelRoom: 64,
    tipTitle: i => res.rows[i].city, tip: i => [`Median days on market: ${days(res.rows[i].median)}`, `Sales used: ${num(res.rows[i].sales)}`],
  });
  el("q8-table").innerHTML = table(["City", "Median days on market", "Sales used"], res.rows.map(x => ({ highlight: res.shortest.includes(x.city), cells: [esc(x.city), days(x.median), num(x.sales)] })));
}

export function renderQ9(data, s) {
  const city = data.cities[s.q9.city].name;
  const res = computeQ9(data, s.q9.city, s.q9.year);
  chartTitle("q9", `Sales recorded each month in ${city}, ${s.q9.year}`);
  const partial = s.q9.year === 2023 ? " Sales in the dataset start on March 27, 2023." : s.q9.year === 2026 ? " Sales in the dataset end on March 25, 2026." : "";
  if (!res.total) {
    el("q9-answer").innerHTML = `No sales were recorded in ${esc(city)} in ${s.q9.year}.` + partial;
  } else {
    const top = res.busiest.map(i => MONTHS[i]);
    el("q9-answer").innerHTML = `${esc(city)} recorded <strong>${num(res.total)} sales</strong> in ${s.q9.year}. <strong>${listJoin(top)}</strong> ${top.length > 1 ? "tie for" : "had"} the most, with <strong>${num(res.counts[res.busiest[0]])} sales</strong>${top.length > 1 ? " each" : ""}.` + partial;
  }
  el("q9-chart").parentElement.style.height = "300px";
  draw("q9-chart", t => {
    const o = baseOptions(t, { format: v => num(v), integer: true, valueTitle: "Number of sales", categoryTitle: `Month of sale, ${s.q9.year}`, padding: { top: 18 } });
    o.plugins.valueLabels = { format: v => num(v) };
    o.plugins.tooltip.callbacks = { title: items => `${MONTHS[items[0].dataIndex]} ${s.q9.year}`, label: ctx => `Sales: ${num(ctx.raw)}` };
    o.plugins.emptyMessage = { text: res.total ? "" : "No sales in this city and year" };
    return {
      type: "bar",
      data: { labels: MONTHS_SHORT, datasets: [{ data: res.counts, backgroundColor: res.counts.map((c, i) => res.busiest.includes(i) ? t.accent : t.muted), borderRadius: 4, borderSkipped: "start", maxBarThickness: 32 }] },
      options: o,
    };
  });
  el("q9-table").innerHTML = table(["Month", "Sales"], res.counts.map((c, i) => ({ highlight: res.busiest.includes(i), cells: [MONTHS[i], num(c)] })));
}

export function renderQ10(data, s) {
  const { campus, budget, beds } = s.q10;
  chartTitle("q10", `Distance to campus for matching sales near ${data.campuses[campus].short}`);
  if (!Number.isFinite(budget) || budget <= 0) return showError("q10", "Enter a maximum budget, such as 400000.");
  if (!Number.isInteger(beds) || beds < 0) return showError("q10", "Enter a whole number for the minimum bedrooms.");
  const name = data.campuses[campus].name;
  const res = computeQ10(data, campus, Math.min(budget, data.rules.price_max), beds);
  const capped = budget > data.rules.price_max ? ` Sales above ${money(data.rules.price_max)} are never counted, so the budget used is ${money(data.rules.price_max)}.` : "";
  el("q10-answer").innerHTML = res.sales
    ? `<strong>${num(res.sales)} ${res.sales === 1 ? "sale" : "sales"}</strong> near ${esc(name)} cost ${money(budget)} or less and had at least ${num(beds)} ${beds === 1 ? "bedroom" : "bedrooms"}. Their median distance to campus is <strong>${miles(res.median)}</strong>.` + capped
    : `No sales near ${esc(name)} cost ${money(budget)} or less with at least ${num(beds)} bedrooms.` + capped;
  const bins = new Array(16).fill(0);
  res.dist.forEach(d => { bins[Math.min(15, Math.floor(d))]++; });
  el("q10-chart").parentElement.style.height = "300px";
  draw("q10-chart", t => {
    const o = baseOptions(t, { format: v => num(v), integer: true, valueTitle: "Number of sales", categoryTitle: "Straight-line miles to campus", padding: { top: 22 } });
    o.scales.x.ticks.maxRotation = 0;
    o.scales.x.ticks.autoSkip = true;
    o.datasets = { bar: { categoryPercentage: 1, barPercentage: 0.92 } };
    o.plugins.markerLine = { value: res.median, start: 0, width: 1, label: res.sales ? `Median ${miles(res.median)}` : "" };
    o.plugins.emptyMessage = { text: res.sales ? "" : "No sales match these settings" };
    o.plugins.tooltip.callbacks = { title: items => `${items[0].dataIndex} to ${items[0].dataIndex + 1} miles${items[0].dataIndex === 15 ? " (15 or more)" : ""}`, label: ctx => `Sales: ${num(ctx.raw)}` };
    return {
      type: "bar",
      data: { labels: bins.map((b, i) => i === 15 ? "15+" : `${i}–${i + 1}`), datasets: [{ data: bins, backgroundColor: t.mark, borderRadius: 3, borderSkipped: "start" }] },
      options: o,
    };
  });
  el("q10-table").innerHTML = table(["Measure", "Value"], [
    { cells: ["Matching sales", num(res.sales)] },
    { cells: ["Median distance to campus", miles(res.median)], highlight: true },
    { cells: ["Closest", res.sales ? miles(Math.min(...res.dist)) : "—"] },
    { cells: ["Farthest", res.sales ? miles(Math.max(...res.dist)) : "—"] },
  ]);
}

export function readNumber(input) {
  return parseAmount(input.value);
}

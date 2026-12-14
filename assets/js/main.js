import { loadData } from "./data.js";
import { setup, redrawAll, draw, baseOptions } from "./charts.js";
import { readUrl, writeUrl, defaults } from "./state.js";
import { initExplore, syncControls, renderExplore, restyleMap, invalidateMap } from "./explore.js";
import { renderStatic, renderQ7, renderQ8, renderQ9, renderQ10, readNumber } from "./questions.js";
import { money, num, pct, days, esc, el, table, formatAmount } from "./util.js";

let data;
let s;

function update(reason) {
  renderExplore(data, s, reason);
  writeUrl(data, s);
}

function initQuestions() {
  el("q9-city").innerHTML = data.cities.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join("");
  el("q9-year").innerHTML = data.years.map(y => `<option value="${y}">${y}</option>`).join("");
  el("q10-campus").innerHTML = data.campuses.map((c, i) => `<option value="${i}">${esc(c.name)}</option>`).join("");

  el("q7-beds").value = s.q7.beds;
  el("q8-min").value = formatAmount(s.q8.min);
  el("q8-max").value = formatAmount(s.q8.max);
  el("q9-city").value = s.q9.city;
  el("q9-year").value = s.q9.year;
  el("q10-campus").value = s.q10.campus;
  el("q10-budget").value = formatAmount(s.q10.budget);
  el("q10-beds").value = s.q10.beds;

  const on = (id, fn) => {
    el(id).addEventListener("input", fn);
    el(id).addEventListener("change", fn);
  };
  on("q7-beds", () => { s.q7.beds = readNumber(el("q7-beds")); renderQ7(data, s); writeUrl(data, s); });
  on("q8-min", () => { s.q8.min = readNumber(el("q8-min")); renderQ8(data, s); writeUrl(data, s); });
  on("q8-max", () => { s.q8.max = readNumber(el("q8-max")); renderQ8(data, s); writeUrl(data, s); });
  on("q9-city", () => { s.q9.city = Number(el("q9-city").value); renderQ9(data, s); writeUrl(data, s); });
  on("q9-year", () => { s.q9.year = Number(el("q9-year").value); renderQ9(data, s); writeUrl(data, s); });
  on("q10-campus", () => { s.q10.campus = Number(el("q10-campus").value); renderQ10(data, s); writeUrl(data, s); });
  on("q10-budget", () => { s.q10.budget = readNumber(el("q10-budget")); renderQ10(data, s); writeUrl(data, s); });
  on("q10-beds", () => { s.q10.beds = readNumber(el("q10-beds")); renderQ10(data, s); writeUrl(data, s); });
  ["q8-min", "q8-max", "q10-budget"].forEach(id => el(id).addEventListener("blur", e => {
    const v = readNumber(e.target);
    if (Number.isFinite(v)) e.target.value = formatAmount(v);
  }));
}

function renderDynamicQuestions() {
  renderQ7(data, s);
  renderQ8(data, s);
  renderQ9(data, s);
  renderQ10(data, s);
}

function renderInsight() {
  const p = data.answers.p1;
  const rows = p.campuses;
  const short = name => data.campuses.find(c => c.name === name).short;
  const iowa = rows.find(r => r.campus === "The University of Iowa");
  const georgia = rows.find(r => r.campus === "University of Georgia");
  el("p1-numbers").innerHTML =
    `<p>Of the ${num(data.answers.counts.valid)} sales that pass the price rule, <strong>${pct(p.overall_missing_share)}</strong> are missing a list date or a contract date, so their days on market cannot be computed. ` +
    `The blanks are not random. ${pct(p.new_build_share_unlisted)} of the homes sold without a list date were built in the year of the sale or the year before, against ${pct(p.new_build_share_listed)} of listed homes, so new construction is about ${num(p.new_build_share_unlisted / p.new_build_share_listed, 1)} times as common among them.</p>` +
    `<p>I kept only sales with both dates and never treated a blank as zero. The chart shows why that matters. Counting blanks as zero days cuts the overall median from ${days(p.median_listed)} to ${days(p.median_blank_as_zero)}, and it hits campus areas unevenly because their share of blanks runs from ${pct(rows[rows.length - 1].missing_share)} to ${pct(rows[0].missing_share)}. ` +
    `Iowa, with the most blanks (${pct(iowa.missing_share)}), would drop from ${days(iowa.median_listed)} to ${days(iowa.median_blank_as_zero)} and flip from one of the slowest markets in Q5 to the fastest, while Georgia would still read ${days(georgia.median_blank_as_zero)}. ` +
    `Under my rule Q5's answer reflects how long listed homes take to go under contract; the cost is that it says nothing about the ${pct(p.no_list_date_share)} of homes that were never listed.</p>`;
  const sorted = [...rows].sort((a, b) => b.median_listed - a.median_listed);
  el("p1-chart").parentElement.style.height = sorted.length * 34 + 90 + "px";
  draw("p1-chart", t => {
    const o = baseOptions(t, { horizontal: true, format: v => num(v), valueTitle: "Median days on market", categoryTitle: "Campus area", padding: { right: 24 } });
    o.plugins.legend.display = true;
    o.plugins.legend.position = "top";
    o.plugins.legend.align = "start";
    o.interaction = { mode: "index", intersect: false, axis: "y" };
    o.plugins.tooltip.displayColors = true;
    o.plugins.tooltip.callbacks = {
      title: items => sorted[items[0].dataIndex].campus,
      label: ctx => `${ctx.dataset.label}: ${days(ctx.raw)}`,
      afterBody: items => `Missing a date: ${pct(sorted[items[0].dataIndex].missing_share)}`,
    };
    return {
      type: "bar",
      data: {
        labels: sorted.map(r => short(r.campus)),
        datasets: [
          { label: "Both dates required (used on this site)", data: sorted.map(r => r.median_listed), backgroundColor: t.mark, borderRadius: 3, borderSkipped: "start", maxBarThickness: 12 },
          { label: "Blank dates counted as 0 days", data: sorted.map(r => r.median_blank_as_zero), backgroundColor: t.accent, borderRadius: 3, borderSkipped: "start", maxBarThickness: 12 },
        ],
      },
      options: o,
    };
  });
  el("p1-table").innerHTML = table(["Campus area", "Missing a date", "Median, both dates", "Median, blanks as 0"], sorted.map(r => ({ cells: [esc(r.campus), pct(r.missing_share), days(r.median_listed), days(r.median_blank_as_zero)] })));
}

function fillCounts() {
  const c = data.answers.counts;
  const long = iso => new Date(iso + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  document.querySelectorAll("[data-count]").forEach(node => {
    const key = node.dataset.count;
    const v = c[key];
    node.textContent = key === "max_price" ? money(v) : key.endsWith("_sale") ? long(v) : num(v);
  });
}

function initNav() {
  const bar = document.querySelector(".section-nav .wrap");
  const links = [...bar.querySelectorAll("a")];
  const byId = new Map(links.map(a => [a.getAttribute("href").slice(1), a]));
  const seen = new Map();
  let current = null;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
    let best = null;
    seen.forEach((ratio, id) => { if (ratio > 0 && (!best || ratio > seen.get(best))) best = id; });
    if (best === current) return;
    current = best;
    links.forEach(a => a.classList.toggle("is-active", a === byId.get(best)));
    const a = byId.get(best);
    if (!a) return;
    const left = a.offsetLeft - bar.offsetLeft;
    if (left < bar.scrollLeft || left + a.offsetWidth > bar.scrollLeft + bar.clientWidth) {
      bar.scrollTo({ left: Math.max(0, left - 16) });
    }
  }, { rootMargin: "-80px 0px -45% 0px", threshold: [0, 0.1, 0.3, 0.6] });
  byId.forEach((a, id) => { const sec = document.getElementById(id); if (sec) observer.observe(sec); });
}

function initTheme() {
  const button = el("theme-toggle");
  const sync = () => {
    const dark = document.documentElement.dataset.theme === "dark";
    button.setAttribute("aria-pressed", String(dark));
    button.querySelector(".theme-label").textContent = dark ? "Light mode" : "Dark mode";
    button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  };
  sync();
  button.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    sync();
    redrawAll();
    restyleMap();
    renderExplore(data, s);
  });
}

function initButtons() {
  el("f-reset").addEventListener("click", () => {
    const d = defaults(data);
    s.f = d.f;
    syncControls(data, s);
    update("loc");
  });
  el("f-copy").addEventListener("click", async () => {
    const status = el("copy-status");
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = "Link copied";
    } catch (e) {
      status.textContent = "Copy the address bar to share this view";
    }
    setTimeout(() => { status.textContent = ""; }, 2500);
  });
}

async function start() {
  setup();
  try {
    data = await loadData();
  } catch (e) {
    el("loading").innerHTML = '<p class="loading-error">The data could not be loaded. Refresh the page to try again.</p>';
    console.error(e);
    return;
  }
  s = readUrl(data);
  el("count-all").textContent = num(data.answers.counts.rows);
  el("count-valid").textContent = num(data.answers.counts.valid);
  fillCounts();
  initTheme();
  initExplore(data, s, update);
  syncControls(data, s);
  initButtons();
  initQuestions();
  renderExplore(data, s, "loc");
  renderStatic(data);
  renderDynamicQuestions();
  renderInsight();
  document.body.classList.remove("is-loading");
  el("loading").hidden = true;
  invalidateMap();
  renderExplore(data, s, "loc");
  writeUrl(data, s);
  if (document.fonts) document.fonts.ready.then(() => redrawAll());

  let wide = window.innerWidth >= 640;
  window.addEventListener("resize", () => {
    const now = window.innerWidth >= 640;
    if (now === wide) return;
    wide = now;
    renderStatic(data);
    renderDynamicQuestions();
    renderInsight();
    renderExplore(data, s);
  });
  initNav();
}

start();

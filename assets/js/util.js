export function median(values) {
  if (!values.length) return null;
  const s = Float64Array.from(values).sort();
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function ties(items, key, best) {
  const vals = items.map(x => x[key]).filter(v => v !== null);
  if (!vals.length) return [];
  const target = best === "max" ? Math.max(...vals) : Math.min(...vals);
  return items.filter(x => x[key] === target);
}

export function money(x) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  return "$" + Math.round(x).toLocaleString("en-US");
}

export function moneyShort(x) {
  if (x >= 1e6) return "$" + parseFloat((x / 1e6).toFixed(2)) + "M";
  if (x >= 1e3) return "$" + Math.round(x / 1e3) + "K";
  return "$" + Math.round(x);
}

export function num(x, digits = 0) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  return x.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function pct(x, digits = 1, signed = false) {
  if (x === null || x === undefined || Number.isNaN(x)) return "—";
  const text = (Math.abs(x) * 100).toFixed(digits) + "%";
  if (x < 0) return "−" + text;
  return signed && x > 0 ? "+" + text : text;
}

export function days(x) {
  if (x === null || x === undefined) return "—";
  return num(x, 1) + (x === 1 ? " day" : " days");
}

export function miles(x) {
  if (x === null || x === undefined) return "—";
  return milesNum(x) + " mi";
}

export function milesNum(x) {
  if (x === null || x === undefined) return "—";
  return x.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export function listJoin(items) {
  const sep = items.some(x => String(x).includes(",")) ? "; " : ", ";
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return items[0] + (sep === "; " ? "; and " : " and ") + items[1];
  return items.slice(0, -1).join(sep) + sep + "and " + items[items.length - 1];
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function el(id) {
  return document.getElementById(id);
}

export function parseAmount(text) {
  const cleaned = String(text).replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function table(headers, rows, opts = {}) {
  const head = "<tr>" + headers.map((h, i) => `<th scope="col"${i ? ' class="num"' : ""}>${h}</th>`).join("") + "</tr>";
  const body = rows.map(r => {
    const cls = r.highlight ? ' class="is-answer"' : "";
    return `<tr${cls}>` + r.cells.map((c, i) => i ? `<td class="num" data-label="${esc(headers[i])}">${c}</td>` : `<th scope="row">${c}</th>`).join("") + "</tr>";
  }).join("");
  return `<table class="data-table${opts.compact ? " compact" : ""}"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

export function formatAmount(v) {
  return Number.isFinite(v) ? Math.round(v).toLocaleString("en-US") : "";
}

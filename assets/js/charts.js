const charts = {};

export function theme() {
  const css = getComputedStyle(document.documentElement);
  const v = name => css.getPropertyValue(name).trim();
  return {
    surface: v("--surface"),
    raised: v("--surface-raised"),
    text: v("--text"),
    text2: v("--text-2"),
    text3: v("--text-3"),
    grid: v("--grid"),
    baseline: v("--baseline"),
    border: v("--border"),
    muted: v("--mark-muted"),
    mark: v("--mark"),
    accent: v("--accent"),
    accent2: v("--accent-2"),
    negative: v("--negative"),
    font: v("--font-body") || "system-ui, sans-serif",
  };
}

const valueLabels = {
  id: "valueLabels",
  afterDatasetsDraw(chart, args, opts) {
    if (!opts || !opts.format) return;
    const t = theme();
    const ctx = chart.ctx;
    const horizontal = chart.options.indexAxis === "y";
    const index = opts.dataset || 0;
    const values = chart.data.datasets[index].data;
    ctx.save();
    ctx.font = `600 11px ${t.font}`;
    ctx.fillStyle = t.text2;
    chart.getDatasetMeta(index).data.forEach((bar, i) => {
      const v = values[i];
      if (v === null || v === undefined) return;
      const text = opts.format(v, i);
      if (horizontal) {
        const neg = v < 0;
        ctx.textAlign = neg ? "right" : "left";
        ctx.textBaseline = "middle";
        const gap = opts.offset || 6;
        ctx.fillText(text, bar.x + (neg ? -gap : gap), bar.y);
      } else {
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(text, bar.x, bar.y - 4);
      }
    });
    ctx.restore();
  },
};

const slopeLabels = {
  id: "slopeLabels",
  afterDatasetsDraw(chart, args, opts) {
    if (!opts || !opts.left) return;
    const t = theme();
    const ctx = chart.ctx;
    ctx.save();
    ctx.textBaseline = "middle";
    chart.data.datasets.forEach((ds, i) => {
      const pts = chart.getDatasetMeta(i).data;
      if (pts.length < 2) return;
      const strong = opts.strong[i];
      ctx.font = `${strong ? 700 : 400} 11px ${t.font}`;
      ctx.fillStyle = strong ? t.text : t.text3;
      ctx.textAlign = "right";
      ctx.fillText(opts.left[i], pts[0].x - 10, pts[0].y);
      ctx.textAlign = "left";
      ctx.fillText(opts.right[i], pts[1].x + 10, pts[1].y);
    });
    ctx.restore();
  },
};

const markerLine = {
  id: "markerLine",
  afterDatasetsDraw(chart, args, opts) {
    if (!opts || opts.value === null || opts.value === undefined) return;
    const t = theme();
    const x = chart.scales.x;
    const step = x.getPixelForValue(1) - x.getPixelForValue(0);
    const px = x.getPixelForValue(0) - step / 2 + (opts.value - opts.start) / opts.width * step;
    const ctx = chart.ctx;
    const top = chart.chartArea.top;
    ctx.save();
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, top + 14);
    ctx.lineTo(px, chart.chartArea.bottom);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 11px ${t.font}`;
    ctx.fillStyle = t.text;
    const right = px + 120 > chart.chartArea.right;
    ctx.textAlign = right ? "right" : "left";
    ctx.textBaseline = "top";
    ctx.fillText(opts.label, px + (right ? -6 : 6), top);
    ctx.restore();
  },
};

const emptyMessage = {
  id: "emptyMessage",
  afterDraw(chart, args, opts) {
    if (!opts || !opts.text) return;
    const t = theme();
    const ctx = chart.ctx;
    const a = chart.chartArea;
    ctx.save();
    ctx.fillStyle = t.surface;
    ctx.fillRect(a.left, a.top, a.right - a.left, a.bottom - a.top);
    ctx.font = `500 14px ${t.font}`;
    ctx.fillStyle = t.text2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.text, (a.left + a.right) / 2, (a.top + a.bottom) / 2);
    ctx.restore();
  },
};

export function isNarrow() {
  return window.innerWidth < 640;
}

export function setup() {
  Chart.register(valueLabels, slopeLabels, markerLine, emptyMessage);
}

export function baseOptions(t, opts = {}) {
  const horizontal = opts.horizontal;
  const valueAxis = {
    beginAtZero: opts.zero !== false,
    grid: { color: t.grid, drawTicks: false },
    border: { display: false },
    ticks: { color: t.text3, padding: 6, maxTicksLimit: 6, callback: opts.format || (v => v), precision: opts.integer ? 0 : undefined },
    suggestedMax: opts.integer ? 1 : undefined,
    title: { display: !!opts.valueTitle, text: opts.valueTitle, color: t.text2, font: { family: t.font, size: 12, weight: 600 } },
  };
  const categoryAxis = {
    grid: { display: false },
    border: { color: t.baseline },
    ticks: { color: t.text2, autoSkip: false, font: { family: t.font, size: isNarrow() ? 10 : 11 } },
    title: { display: !!opts.categoryTitle && !(horizontal && isNarrow()), text: opts.categoryTitle, color: t.text2, font: { family: t.font, size: 12, weight: 600 } },
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 200 },
    indexAxis: horizontal ? "y" : "x",
    layout: { padding: opts.padding || 0 },
    interaction: { mode: "nearest", intersect: true, axis: horizontal ? "y" : "x" },
    plugins: {
      legend: { display: false, labels: { color: t.text2, font: { family: t.font, size: 12 }, usePointStyle: true, boxWidth: 8 } },
      tooltip: {
        backgroundColor: t.raised,
        borderColor: t.border,
        borderWidth: 1,
        titleColor: t.text,
        bodyColor: t.text2,
        titleFont: { family: t.font, size: 13, weight: 600 },
        bodyFont: { family: t.font, size: 12 },
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        caretSize: 6,
      },
    },
    scales: horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis },
  };
}

export function draw(id, build) {
  if (charts[id]) charts[id].destroy();
  const canvas = document.getElementById(id);
  charts[id] = new Chart(canvas, build(theme()));
  charts[id].$build = build;
  return charts[id];
}

export function redrawAll() {
  Object.keys(charts).forEach(id => draw(id, charts[id].$build));
}

export function barColors(t, items, pick) {
  return items.map((x, i) => pick(x, i) || t.muted);
}

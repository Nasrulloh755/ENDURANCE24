import Chart from "chart.js/auto";

const gold = "#e7bd67",
  blue = "#a5b9c9",
  grid = "#34393c",
  muted = "#b7bdc0";
const charts = [];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const time = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const label = (r) => "#" + r.number + " " + r.team;

// Write values outside the marks so equal totals and small time differences are readable.
const values = {
  id: "raceValues",
  afterDatasetsDraw(chart) {
    const {
      ctx,
      scales: { y },
    } = chart;
    ctx.save();
    ctx.fillStyle = "#f5f4f0";
    ctx.font = '600 12px "Inter Variable", sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    chart.data.datasets[0].data.forEach((d, i) => {
      ctx.fillText(
        chart.canvas.id === "laps" ? d.laps : d.best,
        chart.width - 2,
        y.getPixelForValue(i),
      );
    });
    ctx.restore();
  },
};

// Keep team names intact. Spread long labels over two lines at word boundaries.
function teamLabel(value) {
  const name = this.getLabelForValue(value);
  const { ctx, width } = this.chart;
  ctx.save();
  ctx.font = '12px "Inter Variable", sans-serif';
  // Chart.js reserves up to half the inner canvas width for category ticks.
  const padding = this.chart.options.layout.padding.right;
  const available = Math.min(width * 0.415, (width - padding) / 2 - 12);
  const lines = [""];
  for (const word of name.split(" ")) {
    const next = (lines.at(-1) + " " + word).trim();
    if (ctx.measureText(next).width > available) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  ctx.restore();
  return lines;
}

function draw(id, rows, category) {
  const canvas = document.getElementById(id),
    scatter = id === "scatter",
    bar = id === "laps";
  const min = bar ? 0 : Math.floor(Math.min(...rows.map((r) => r.seconds)));
  const max = bar
    ? Math.ceil(rows[0].laps / 50) * 50
    : Math.ceil(Math.max(...rows.map((r) => r.seconds)));
  const limits = time(min) + "–" + time(max);
  const laps = rows.map((r) => r.laps);
  const low = Math.max(0, Math.floor((Math.min(...laps) - 4) / 20) * 20);
  const high = Math.ceil((Math.max(...laps) + 4) / 20) * 20;
  canvas.closest("article").querySelector("p").textContent =
    category +
    " · " +
    (bar
      ? "Top 8 · total laps from zero"
      : scatter
        ? rows.length + " cars · " + low + "–" + high + " laps"
        : "Top 8 · " + limits + " · left is faster");
  canvas.setAttribute(
    "aria-label",
    rows.map((r) => label(r) + ", " + r.laps + " laps, " + r.best).join(". "),
  );
  const data = rows.map((r, i) => ({
    ...r,
    x: bar ? r.laps : r.seconds,
    y: scatter ? r.laps : i,
  }));
  const mark = data.map((d, i) =>
    (id === "fast" ? i === 0 : d.rank === 1) ? gold : bar ? "#64717b" : blue,
  );
  const axis = {
    border: { display: false },
    grid: { color: grid, drawTicks: false },
    ticks: { color: muted, font: { size: 11.5 } },
  };
  const chart = new Chart(canvas, {
    type: bar ? "bar" : "scatter",
    data: {
      labels: scatter ? [] : rows.map(label),
      datasets: [
        {
          data,
          backgroundColor: mark,
          barThickness: 14,
          borderRadius: 3,
          borderSkipped: false,
          pointBorderWidth: 0,
          pointRadius: 5,
          pointHoverRadius: 6,
          pointHitRadius: 8,
          clip: false,
        },
      ],
    },
    plugins: scatter ? [] : [values],
    options: {
      indexAxis: bar ? "y" : "x",
      responsive: true,
      maintainAspectRatio: false,
      animation: reduced.matches
        ? false
        : { duration: 540, easing: "easeOutCubic" },
      layout: {
        padding: {
          right: scatter ? 8 : bar ? 34 : 67,
          top: 9,
          bottom: 0,
        },
      },
      interaction: {
        mode: "nearest",
        axis: scatter ? "xy" : "y",
        intersect: scatter,
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          backgroundColor: "#060809fa",
          titleColor: gold,
          bodyColor: "white",
          callbacks: {
            title: (items) => label(items[0].raw),
            label: ({ raw: r }) =>
              r.laps + " laps · " + r.best + " on lap " + r.bestLap,
          },
        },
      },
      scales: {
        x: {
          ...axis,
          type: "linear",
          min,
          max,
          display: true,
          ticks: {
            ...axis.ticks,
            stepSize: bar ? 100 : 1,
            maxTicksLimit: 7,
            maxRotation: 0,
            callback: (value) => {
              if (!scatter && value !== min && value !== max) return null;
              return bar ? value : time(value);
            },
            padding: 7,
          },
          grid: { display: false },
          title: {
            display: true,
            text: bar ? "Laps completed" : "Fastest lap (m:ss)",
            color: muted,
            font: { size: 12 },
          },
        },
        y: scatter
          ? {
              ...axis,
              min: low,
              max: high,
              ticks: { ...axis.ticks, padding: 6, stepSize: (high - low) / 4 },
              title: {
                display: true,
                text: "Laps",
                color: muted,
                font: { size: 12 },
              },
            }
          : {
              ...axis,
              type: "category",
              offset: true,
              reverse: false,
              grid: { ...axis.grid, display: !bar },
              ticks: {
                color: "#eeefed",
                padding: 4,
                crossAlign: "far",
                font: {
                  family: '"Inter Variable", sans-serif',
                  size: 12,
                  lineHeight: 1.08,
                },
                autoSkip: false,
                callback: teamLabel,
              },
            },
      },
    },
  });
  charts.push(chart);
}

export function renderCharts(all, category) {
  charts.splice(0).forEach((c) => c.destroy());
  const rows = all.filter((r) => r.class === category);
  const byDistance = [...rows].sort(
    (a, b) => b.laps - a.laps || a.rank - b.rank,
  );
  const byTime = [...rows].sort(
    (a, b) => a.seconds - b.seconds || a.rank - b.rank,
  );
  draw("laps", byDistance.slice(0, 8), category);
  draw("fast", byTime.slice(0, 8), category);
  draw("scatter", rows, category);
  const winner = rows.find((r) => r.rank === 1),
    fastest = byTime[0];
  const tied = rows.filter((r) => r.laps === winner.laps).length;
  document.querySelector("#insight").textContent =
    "Insight: " +
    label(fastest) +
    " set the fastest lap (" +
    fastest.best +
    "). " +
    label(winner) +
    " won " +
    category +
    " with " +
    winner.laps +
    " laps." +
    (tied > 1 ? " " + tied + " cars shared that distance." : "");
}

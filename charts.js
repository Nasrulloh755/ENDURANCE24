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
    ctx.font = '11px "Inter Variable", sans-serif';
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

function draw(id, rows, category) {
  const canvas = document.getElementById(id),
    scatter = id === "scatter",
    bar = id === "laps";
  const min = bar
    ? 0
    : Math.floor(Math.min(...rows.map((r) => r.seconds))) - Number(scatter);
  const max = bar
    ? Math.ceil(rows[0].laps / 10) * 10
    : Math.ceil(Math.max(...rows.map((r) => r.seconds)));
  const limits = time(min) + "–" + time(max);
  canvas.closest("article").querySelector("p").textContent =
    category +
    " · " +
    (bar
      ? "Top 8 by laps · from zero"
      : scatter
        ? "One dot per car · faster to the left"
        : "Top 8 · " + limits + " · faster to the left");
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
    ticks: { color: muted, font: { size: 10 } },
  };
  const chart = new Chart(canvas, {
    type: bar ? "bar" : "scatter",
    data: {
      labels: scatter ? [] : rows.map(label),
      datasets: [
        {
          data,
          backgroundColor: mark,
          barThickness: 11,
          borderRadius: 3,
          borderSkipped: false,
          pointBorderWidth: 0,
          pointRadius: scatter ? 4.4 : 4.6,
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
          right: scatter ? 8 : bar ? 31 : 58,
          top: 6,
          bottom: scatter ? 0 : 10,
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
          display: scatter,
          ticks: {
            ...axis.ticks,
            stepSize: 1,
            maxTicksLimit: 10,
            maxRotation: 0,
            callback: time,
            padding: 7,
          },
          grid: { display: false },
          title: {
            display: scatter,
            text: "Fastest lap (m:ss) →",
            color: muted,
            font: { size: 11 },
          },
        },
        y: scatter
          ? {
              ...axis,
              min: 0,
              max: Math.ceil(Math.max(...rows.map((d) => d.laps)) / 50) * 50,
              ticks: { ...axis.ticks, padding: 6, stepSize: 100 },
              title: {
                display: true,
                text: "Laps",
                color: muted,
                font: { size: 11 },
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
                font: { family: '"Inter Variable", sans-serif', size: 10.5 },
                autoSkip: false,
                callback(value) {
                  const name = this.getLabelForValue(value);
                  const width = this.chart.width * 0.405;
                  let short = name;
                  const ctx = this.chart.ctx;
                  ctx.save();
                  ctx.font = '10.5px "Inter Variable", sans-serif';
                  while (
                    short.length &&
                    ctx.measureText(short + "…").width > width
                  )
                    short = short.slice(0, -1);
                  ctx.restore();
                  return short === name ? name : short + "…";
                },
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

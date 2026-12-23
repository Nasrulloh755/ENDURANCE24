import Chart from "chart.js/auto";

const gold = "#e7bd67",
  blue = "#a5b9c9",
  grid = "#34393c",
  muted = "#b7bdc0";
const charts = new Map();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const time = (s) =>
  Math.floor(Math.round(s) / 60) +
  ":" +
  String(Math.round(s) % 60).padStart(2, "0");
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
    ctx.font = '600 13px "Inter Variable", sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    chart.data.datasets[0].data.forEach((d, i) => {
      ctx.fillText(d.x, chart.width - 2, y.getPixelForValue(i));
    });
    ctx.restore();
  },
};

// Keep team names intact. Spread long labels over two lines at word boundaries.
function teamLabel(value) {
  const name = this.getLabelForValue(value);
  const { ctx, width } = this.chart;
  ctx.save();
  ctx.font = '13px "Inter Variable", sans-serif';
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

const $ = (id) => document.getElementById(id);
const pct = (n, total) =>
  (n / total).toLocaleString("id-ID", {
    style: "percent",
    maximumFractionDigits: 1,
  });
const duration = (ms) =>
  time(Math.floor(ms / 1000)) + "." + String(ms % 1000).padStart(3, "0");
const diff = (s) => s.toFixed(3).replace(".", ",");
const position = (c) =>
  c.classPosition
    ? "P" + c.classPosition + " " + c.class + " · P" + c.overall + " umum"
    : c.class + " · Tidak finis";
const axis = (title, ticks = {}, gridLines = true) => ({
  title: {
    display: true,
    text: title,
    color: muted,
    font: { size: 13, weight: 500 },
  },
  grid: { color: grid, drawTicks: false, display: gridLines },
  border: { display: false },
  ticks: {
    color: muted,
    font: { size: 13 },
    padding: 7,
    maxRotation: 0,
    maxTicksLimit: 6,
    ...ticks,
  },
});
function draw(id, type, data, aria, callbacks, options = {}, plugins = []) {
  const canvas = $(id);
  charts.get(id)?.destroy();
  canvas.setAttribute("aria-label", aria);
  charts.set(
    id,
    new Chart(canvas, {
      type,
      data,
      plugins,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced.matches
          ? false
          : { duration: 360, easing: "easeOutCubic" },
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false,
            backgroundColor: "#060809f7",
            titleColor: gold,
            bodyColor: "#fff",
            titleFont: { size: 13 },
            bodyFont: { size: 13 },
            padding: 10,
            callbacks,
          },
        },
        ...options,
      },
    }),
  );
}
let field = "laps",
  expanded = false;
function bars(list) {
  const pit = field === "pits",
    unit = pit ? "pit stop" : "putaran";
  const ranked = [...list].sort(
    (a, b) => b[field] - a[field] || a.overallOrder - b.overallOrder,
  );
  const high = ranked[0][field],
    tied = ranked.filter((c) => c[field] === high).length;
  const rows = expanded ? ranked : ranked.slice(0, 8);
  $("metricTitle").textContent = pit
    ? "Jumlah Pit Stop"
    : "Putaran yang Diselesaikan";
  $("barHelp").textContent =
    (expanded ? "Semua peserta" : "Delapan mobil teratas") +
    " menurut jumlah " +
    unit +
    ". Batang sama panjang berarti seri. Urutan seri mengikuti klasifikasi resmi.";
  if (!expanded && ranked[8][field] === rows[7][field]) {
    const extra = ranked
      .slice(8)
      .filter((c) => c[field] === rows[7][field]).length;
    $("barHelp").textContent =
      "Delapan teratas menurut jumlah " +
      unit +
      ". Ada " +
      extra +
      " mobil lain dengan nilai yang sama seperti baris terakhir. Urutan seri mengikuti klasifikasi.";
  }
  $("expand").textContent = expanded
    ? "Ringkas"
    : "Lihat semua (" + list.length + ")";
  $("expand").setAttribute("aria-expanded", expanded);
  for (const b of $("metric").children) {
    b.setAttribute("aria-pressed", b.dataset.field === field);
    b.onclick = () => {
      field = b.dataset.field;
      bars(list);
    };
  }
  $("expand").onclick = () => {
    expanded = !expanded;
    bars(list);
  };
  $("laps").parentElement.style.setProperty(
    "--plot-h",
    expanded ? list.length * 49 + 60 + "px" : "",
  );
  const frame = $("laps").parentElement.parentElement;
  if (expanded) {
    frame.tabIndex = 0;
    frame.setAttribute("role", "region");
    frame.setAttribute(
      "aria-label",
      "Peringkat lengkap. Gulir untuk melihat peserta lain.",
    );
  } else {
    for (const attr of ["tabindex", "role", "aria-label"])
      frame.removeAttribute(attr);
  }
  frame.scrollTop = 0;
  const first = ranked[0],
    runner = ranked[1],
    champ = list[0];
  const tiedText =
    tied > 1
      ? tied + " mobil sama-sama mencatat " + high + " " + unit + "."
      : "#" +
        first.number +
        " mencatat " +
        high +
        " " +
        unit +
        ", unggul " +
        (high - runner[field]) +
        " " +
        unit +
        " atas #" +
        runner.number +
        ".";
  $("barText").textContent = pit
    ? label(first) +
      " mencatat " +
      high +
      " pit stop" +
      (tied > 1 ? ", sama dengan " + (tied - 1) + " mobil lain" : "") +
      ". Juara " +
      (list.length === 62 ? "umum" : champ.class) +
      " #" +
      champ.number +
      " tercatat " +
      champ.pits +
      " kali masuk pit. Jumlah kunjungan saja belum menunjukkan waktu yang dihabiskan di pit."
    : tiedText +
      " " +
      (first.laps === runner.laps
        ? "#" +
          first.number +
          " menang dengan selisih " +
          runner.gap.replace(".", ",") +
          " detik dari #" +
          runner.number +
          "."
        : label(first) +
          " memenangi kelas " +
          first.class +
          " dengan " +
          first.pits +
          " pit stop, sedangkan #" +
          runner.number +
          " mencatat " +
          runner.pits +
          ".");
  draw(
    "laps",
    "bar",
    {
      labels: rows.map(label),
      datasets: [
        {
          data: rows.map((c, i) => ({ ...c, x: c[field], y: i })),
          backgroundColor: rows.map((c) =>
            c.classPosition === 1 ? gold : "#70818e",
          ),
          barThickness: 17,
          borderRadius: 3,
          borderSkipped: false,
        },
      ],
    },
    rows.map((r) => label(r) + ", " + r[field] + " " + unit).join(". "),
    {
      title: (items) => label(items[0].raw),
      label: ({ raw: r }) => [
        r.x + " " + unit,
        high === r.x
          ? "Jumlah terbanyak"
          : high - r.x + " " + unit + " di bawah nilai tertinggi",
        position(r),
      ],
    },
    {
      indexAxis: "y",
      layout: { padding: { right: 35 } },
      interaction: { mode: "nearest", axis: "y", intersect: false },
      scales: {
        x: {
          ...axis("Jumlah " + unit, { precision: 0, maxTicksLimit: 4 }),
          beginAtZero: true,
        },
        y: axis("", { autoSkip: false, callback: teamLabel }, false),
      },
    },
    [values],
  );
}

function statusChart(rows) {
  const n = rows.length,
    retired = rows.filter((c) => !c.classPosition),
    counts = [n - retired.length, retired.length];
  const labels = ["Terklasifikasi", "Tidak finis"],
    colors = [gold, "#7f98aa"];
  const describe = (i) => counts[i] + " mobil · " + pct(counts[i], n);
  $("legend").innerHTML = labels
    .map(
      (t, i) =>
        '<div><i style="background:' +
        colors[i] +
        '"></i>' +
        t +
        "<strong>" +
        describe(i) +
        "</strong></div>",
    )
    .join("");
  const most = retired.reduce((a, b) => (a.laps >= b.laps ? a : b));
  $("statusText").textContent =
    counts[0] +
    " dari " +
    n +
    " peserta masuk klasifikasi resmi. Dari " +
    retired.length +
    " mobil yang tidak finis, #" +
    most.number +
    " menempuh putaran terbanyak (" +
    most.laps +
    "), tetapi tidak mendapat posisi akhir.";
  draw(
    "status",
    "doughnut",
    {
      labels,
      datasets: [
        {
          data: counts,
          backgroundColor: colors,
          borderColor: "#171a1c",
          borderWidth: 3,
          hoverOffset: 5,
        },
      ],
    },
    labels.map((t, i) => t + " " + describe(i)).join(". "),
    {
      title: (items) => labels[items[0].dataIndex],
      label: (item) => describe(item.dataIndex),
    },
    { cutout: "74%", layout: { padding: 8 } },
    [
      {
        id: "total",
        afterDatasetsDraw(chart) {
          const { ctx } = chart,
            { x, y } = chart.getDatasetMeta(0).data[0];
          ctx.save();
          ctx.textAlign = "center";
          ctx.fillStyle = "#f4f2ed";
          ctx.font = '700 36px "Inter Variable"';
          ctx.fillText(n, x, y + 3);
          ctx.fillStyle = muted;
          ctx.font = '14px "Inter Variable"';
          ctx.fillText("peserta", x, y + 26);
          ctx.restore();
        },
      },
    ],
  );
}

function scatter(rows, fast, champ) {
  const delta = diff(champ.seconds - fast.seconds);
  $("scatterText").textContent =
    label(fast) +
    " mencatat " +
    fast.best +
    ", lebih cepat " +
    delta +
    " detik dari #" +
    champ.number +
    " (" +
    champ.best +
    "). " +
    (fast.laps === champ.laps
      ? "Keduanya menyelesaikan " + champ.laps + " putaran"
      : "#" + fast.number + " menempuh " + fast.laps + " putaran") +
    ", tetapi #" +
    champ.number +
    " menjuarai " +
    (rows.length === 62 ? "balapan" : "kelas " + champ.class) +
    ". Waktu satu putaran saja tidak menentukan hasil.";
  const times = rows.map((c) => c.seconds),
    laps = rows.map((c) => c.laps);
  const data = rows
    .slice()
    .reverse()
    .map((c) => ({ ...c, x: c.seconds, y: c.laps }));
  draw(
    "scatter",
    "scatter",
    {
      datasets: [
        {
          data,
          backgroundColor: data.map((c) =>
            c.classPosition === 1 ? gold : blue,
          ),
          pointRadius: data.map((c) => (c.classPosition === 1 ? 7 : 5)),
          pointHitRadius: 6,
          pointHoverRadius: 8,
          borderWidth: 1.2,
          borderColor: "#11171b",
          clip: false,
        },
      ],
    },
    rows
      .map((c) => label(c) + " " + c.best + " · " + c.laps + " putaran")
      .join(". "),
    {
      title: (items) => label(items[0].raw),
      label: ({ raw: r }) => [
        r.model,
        position(r),
        r.laps + " putaran",
        r.best + " · putaran ke-" + r.bestLap,
      ],
    },
    {
      layout: { padding: { top: 10, right: 10 } },
      scales: {
        x: {
          ...axis(
            "Waktu terbaik (menit:detik)",
            {
              count:
                Math.ceil(Math.max(...times) + 0.12) -
                Math.floor(Math.min(...times) - 0.12) +
                1,
              callback: time,
              maxTicksLimit: 5,
            },
            false,
          ),
          min: Math.floor(Math.min(...times) - 0.12),
          max: Math.ceil(Math.max(...times) + 0.12),
        },
        y: {
          ...axis("Jumlah putaran", { precision: 0 }),
          min: Math.max(0, Math.floor((Math.min(...laps) - 8) / 20) * 20),
          max: Math.ceil((Math.max(...laps) + 8) / 20) * 20,
        },
      },
    },
  );
}

function trend(rows, series, initial, fast) {
  const first = $("first"),
    second = $("second"),
    period = $("period");
  const byNumber = (n) => rows.find((c) => c.number === n);
  const option = (c) => new Option(label(c), c.number);
  function chooseRival() {
    const car = byNumber(first.value);
    const rivals = rows.filter((c) => c.class === car.class && c !== car);
    second.replaceChildren(
      new Option("Tanpa pembanding", ""),
      ...rivals.map(option),
    );
    second.value = rivals.includes(fast) ? fast.number : rivals[0].number;
  }
  function range() {
    const total = Math.max(
      byNumber(first.value).laps,
      byNumber(second.value)?.laps || 0,
    );
    period.replaceChildren();
    for (let i = 1; i <= total; i += 50)
      period.add(new Option(i + "–" + Math.min(i + 49, total), i));
    period.add(new Option("Semua putaran", 0));
    plot();
  }
  function plot() {
    const cars = [byNumber(first.value), byNumber(second.value)].filter(
      Boolean,
    );
    first.title = label(cars[0]);
    second.title = cars[1] ? label(cars[1]) : "Tanpa pembanding";
    const start = +period.value || 1,
      end = Math.min(
        +period.value ? start + 49 : Infinity,
        Math.max(...cars.map((c) => c.laps)),
      );
    const labels = Array.from({ length: end - start + 1 }, (_, i) => i + start);
    const sets = cars.map((c, i) => ({
      label: label(c),
      data: labels.map((n) => series[c.number][n - 1] ?? null),
      borderColor: i ? blue : gold,
      pointBackgroundColor: i ? blue : gold,
      pointRadius: labels.length <= 50 ? 1.8 : 0,
      pointHoverRadius: 4,
      borderWidth: labels.length <= 50 ? 2 : 1.35,
      borderDash: i ? [5, 3] : [],
      tension: 0,
      spanGaps: false,
    }));
    const values = sets.flatMap((s) => s.data).filter((t) => t !== null);
    $("compareNames").textContent = cars.map((c) => label(c)).join("  ·  ");
    const sentences = sets.map((set, i) => {
      const valid = set.data.filter((v) => v !== null);
      if (!valid.length)
        return "#" + cars[i].number + " tidak mencatat waktu pada rentang ini.";
      const median = valid.sort((a, b) => a - b),
        middle = Math.floor(median.length / 2);
      const ms = Math.round(
        (median[middle] + median[Math.floor((median.length - 1) / 2)]) / 2,
      );
      return (
        "Median #" +
        cars[i].number +
        " pada putaran " +
        start +
        "–" +
        (start + valid.length - 1) +
        " adalah " +
        duration(ms) +
        "."
      );
    });
    if (sets.length === 2 && cars.every((c) => c.laps >= start)) {
      const shared = labels.filter((n) => cars.every((c) => c.laps >= n));
      const wins = shared.filter(
        (n) => series[cars[0].number][n - 1] < series[cars[1].number][n - 1],
      ).length;
      sentences.push(
        "#" +
          cars[0].number +
          " lebih cepat pada " +
          wins +
          " dari " +
          shared.length +
          " putaran yang bisa dibandingkan.",
      );
    }
    if (sets.length === 1)
      sentences.push(
        "Putaran terlama di rentang ini adalah putaran ke-" +
          (start + sets[0].data.indexOf(Math.max(...values))) +
          " (" +
          duration(Math.max(...values)) +
          ").",
      );
    const exceptions = cars.filter((c, i) =>
      sets[i].data.some((t) => t !== null && t < Math.round(c.seconds * 1000)),
    );
    if (exceptions.length)
      sentences.push(
        "Catatan mentah " +
          exceptions.map((c) => "#" + c.number).join(" dan ") +
          " memuat waktu di bawah waktu terbaik yang diakui FIA.",
      );
    $("lineText").textContent = sentences.join(" ");
    $("lapRows").innerHTML =
      "<table><caption>" +
      cars[0].class +
      " · waktu tercatat</caption><thead><tr><th>Putaran</th>" +
      cars.map((c) => "<th>#" + c.number + "</th>").join("") +
      "</tr></thead><tbody>" +
      labels
        .map(
          (n, i) =>
            "<tr><td>" +
            n +
            "</td>" +
            sets
              .map(
                (s) =>
                  "<td>" + (s.data[i] ? duration(s.data[i]) : "—") + "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table>";
    $("lapRows").scrollTop = 0;
    const low = Math.floor(Math.min(...values) / 1000) - 1;
    const step = Math.ceil(
      (Math.ceil(Math.max(...values) / 1000) + 1 - low) / 5,
    );
    draw(
      "trend",
      "line",
      { labels, datasets: sets },
      sets.map((s) => s.label).join(" dan ") +
        ", putaran " +
        start +
        " hingga " +
        end +
        ". Tabel waktu tersedia di bawah grafik.",
      {
        title: (items) => "Putaran ke-" + items[0].label,
        label: (item) => [item.dataset.label, duration(item.raw)],
      },
      {
        interaction: { mode: "index", axis: "x", intersect: false },
        scales: {
          x: axis("Nomor putaran", { autoSkip: true, maxTicksLimit: 7 }, false),
          y: {
            ...axis("Waktu (menit:detik)", {
              callback: (v) => time(v / 1000),
              count: 6,
            }),
            min: low * 1000,
            max: (low + step * 5) * 1000,
          },
        },
      },
    );
  }
  first.replaceChildren(...rows.map(option));
  first.value = initial.number;
  first.onchange = () => {
    chooseRival();
    range();
  };
  second.onchange = range;
  period.onchange = plot;
  chooseRival();
  range();
}

export function renderCharts(cars, category, series) {
  const rows = cars.filter((c) => !category || c.class === category);
  const champ = rows[0],
    fast = rows.reduce((a, b) => (a.seconds < b.seconds ? a : b));
  $("context").textContent =
    (category || "Semua kelas") + " · 24 Hours of Le Mans 2026";
  $("kpis").innerHTML = [
    ["Peserta", rows.length + " mobil", category || "3 kelas"],
    [
      "Putaran terbanyak",
      Math.max(...rows.map((c) => c.laps)),
      rows.filter((c) => c.laps === champ.laps).length + " mobil",
    ],
    ["Waktu tercepat", fast.best, label(fast)],
    [
      category ? "Juara kelas" : "Juara umum",
      "#" + champ.number + " · P" + champ.overall + " umum",
      champ.team,
    ],
  ]
    .map(
      ([k, v, s]) =>
        "<div><dt>" +
        k +
        "</dt><dd>" +
        v +
        "<small>" +
        s +
        "</small></dd></div>",
    )
    .join("");
  expanded = false;
  bars(rows);
  trend(rows, series, champ, fast);
  statusChart(rows);
  scatter(rows, fast, champ);
}

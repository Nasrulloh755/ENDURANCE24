import { renderCharts } from "./charts.js";

const $ = (s) => document.querySelector(s);
const categories = ["Hypercar", "LMP2", "LMGT3"];
let cars,
  photos,
  series,
  page = 1,
  sort = "rank",
  direction = 1,
  active = "Hypercar";
const credit = (key) =>
  '<a href="/credits.html#p' +
  key +
  '">' +
  (photos[key].license.includes("Public Domain") ? "" : "© ") +
  photos[key].credit +
  " · " +
  (photos[key].license === "Public Domain Mark 1.0"
    ? "PDM 1.0"
    : photos[key].license) +
  "</a>";
const lookup = (n) => cars.find((c) => c.number === n);
const statusOf = (c) =>
  c.status === "Retired" ? "Tidak finis" : "Terklasifikasi";
const gap = (r) =>
  r.gap === "-"
    ? "—"
    : /^\d+\.\d+$/.test(r.gap)
      ? r.gap.replace(".", ",") + " dtk"
      : r.gap.replace(/ Laps?$/, " putaran");

function carousel() {
  const slides = [
    ["hero-15", "15"],
    ["hero-51", "51"],
    ["hero-91", "91"],
  ];
  const area = $("#carousel"),
    motion = matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0,
    paused = motion.matches,
    timer,
    start;
  const dots = [],
    images = [];
  function schedule() {
    clearTimeout(timer);
    if (!paused && !document.hidden && !$("dialog").open)
      timer = setTimeout(() => show(index + 1), 6000);
  }
  function show(i) {
    index = (i + slides.length) % slides.length;
    const [key, n] = slides[index],
      car = lookup(n),
      p = photos[key];
    if (!images[index].hasAttribute("src")) images[index].src = p.file;
    dots.forEach((el, j) => {
      el.setAttribute("aria-pressed", index === j);
      images[j].classList.toggle("current", index === j);
      images[j].setAttribute("aria-hidden", index !== j);
    });
    $("#caption").innerHTML =
      "<span>" +
      p.session +
      " / " +
      car.model +
      " #" +
      n +
      "</span>" +
      credit(key);
    $("#pause").textContent = paused ? "▶" : "Ⅱ";
    $("#pause").setAttribute(
      "aria-label",
      paused ? "Putar tayangan" : "Jeda tayangan",
    );
    schedule();
  }
  slides.forEach(([key, n], i) => {
    const image = new Image();
    image.alt = lookup(n).model + " #" + n + " · " + photos[key].session;
    image.dataset.carNumber = n;
    image.fetchPriority = i ? "low" : "high";
    const loadImage = () => {
      if (!image.hasAttribute("src")) image.src = photos[key].file;
    };
    if (i === 0) loadImage();
    else {
      // Give the initial slide priority on constrained connections.
      setTimeout(loadImage, i * 1500);
    }
    $("#photos").append(image);
    images.push(image);
    const dot = document.createElement("button");
    dot.setAttribute("aria-label", "Tampilkan " + image.alt);
    dot.onclick = () => show(i);
    $("#dots").append(dot);
    dots.push(dot);
  });
  $("#prev").onclick = () => show(index - 1);
  $("#next").onclick = () => show(index + 1);
  $("#pause").onclick = () => {
    paused = !paused;
    show(index);
  };
  area.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      show(index + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
  area.ontouchstart = (e) => {
    start = e.touches[0];
    clearTimeout(timer);
  };
  area.ontouchend = (e) => {
    const dx = e.changedTouches[0].clientX - start.clientX;
    if (
      Math.abs(dx) > 45 &&
      Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - start.clientY)
    )
      show(index + (dx > 0 ? -1 : 1));
    else schedule();
  };
  area.ontouchcancel = schedule;
  motion.onchange = () => {
    paused = motion.matches;
    show(index);
  };
  document.addEventListener("visibilitychange", schedule);
  $("dialog").onclose = schedule;
  show(0);
  // Start the first interval after the initial frame has been laid out.
  requestAnimationFrame(schedule);
}

function details(n) {
  const c = lookup(n),
    p = photos[n],
    dialog = $("dialog");
  $("#category").textContent = "Detail mobil　 /　 " + c.class;
  const img = p
    ? '<img alt="' + c.model + " #" + n + '" src="' + p.file + '">'
    : '<p class="no-photo">Belum ada foto berizin yang terverifikasi untuk #' +
      n +
      '. <a href="https://www.fiawec.com/en/car/2026/' +
      n +
      '?race=4951">Lihat profil resmi ↗</a></p>';
  const stats = [
    ["Posisi kelas", c.classPosition ? "P" + c.classPosition : "—"],
    ["Posisi umum", c.overall ? "P" + c.overall : "—"],
    ["Total putaran", c.laps],
    ["Selisih dari juara kelas", gap(c)],
    ["Waktu terbaik", c.best],
    ["Pada putaran ke", c.bestLap],
    ["Pit stop", c.pits],
    ["Status", statusOf(c)],
  ];
  $("#detail").innerHTML =
    img +
    '<h2 id="carTitle">' +
    c.model +
    "　#" +
    n +
    "</h2><p>" +
    c.team +
    "　·　" +
    c.class +
    '</p><p class="drivers">' +
    c.drivers.join("　·　") +
    "</p><dl>" +
    stats
      .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>")
      .join("") +
    "</dl>" +
    (c.openPit
      ? "<small>Hitungan pit mencakup kunjungan terakhir tanpa catatan keluar.</small>"
      : "") +
    '<small><a href="https://www.fiawec.com/en/race/summary/4951">Hasil FIA WEC</a></small>' +
    (p
      ? "<small>Foto · " +
        p.session +
        " · " +
        credit(n) +
        (n === "37"
          ? " · #37 di sebelah kiri"
          : n === "25"
            ? " · Sponsor berbeda dari Le Mans"
            : "") +
        "</small>"
      : "") +
    '<small><a href="https://assets.lemans.org/explorer/pdf/courses/2026/24-heures-du-mans/spotter-le-mans-2026.pdf#page=' +
    (c.class === "Hypercar"
      ? +n >= 94
        ? 2
        : 1
      : c.class === "LMP2"
        ? +n >= 183
          ? 3
          : 2
        : +n >= 74
          ? 4
          : 3) +
    '">Panduan corak mobil Le Mans 2026 (PDF) ↗</a></small>';
  dialog.showModal();
  dialog.scrollTop = 0;
}
function results() {
  const query = $("#query").value.trim().toLowerCase(),
    scope = $("#scope").value;
  const filtered = cars.filter((r) => {
    if (scope && r.class !== scope) return false;
    if (/^#?\d+$/.test(query)) return r.number === query.replace("#", "");
    return [r.team, r.model, r.class, "#" + r.number, ...r.drivers]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  filtered.sort((a, b) => {
    // Retirements have no finish position, even when sorting in reverse.
    const field = sort === "rank" ? "classPosition" : sort;
    const missing = Number(a[field] == null) - Number(b[field] == null);
    return (
      missing ||
      direction * (a[field] - b[field]) ||
      a.overallOrder - b.overallOrder
    );
  });
  const last = Math.ceil(filtered.length / 5),
    offset = (page - 1) * 5;
  $("#entries").innerHTML = filtered
    .slice(offset, offset + 5)
    .map(
      (r) =>
        "<tr><td>" +
        (r.classPosition ?? "—") +
        '<small class="compact-rank">' +
        (r.overall ? "P" + r.overall + " umum" : "Tidak finis") +
        "</small></td><td>#" +
        r.number +
        '</td><td data-num="#' +
        r.number +
        '"><span class="sr">#' +
        r.number +
        " </span>" +
        r.team +
        "<small>" +
        r.model +
        (scope ? "" : " · " + r.class) +
        "</small>" +
        "</td><td>" +
        r.laps +
        "</td><td>" +
        gap(r) +
        "</td><td>" +
        r.best +
        "</td><td>" +
        (r.overall ?? "—") +
        "</td><td>" +
        r.pits +
        "</td><td>" +
        statusOf(r) +
        '</td><td><button class="link" data-car="' +
        r.number +
        '" aria-label="Detail mobil ' +
        r.number +
        '">Detail  ›</button></td></tr>',
    )
    .join("");
  $("#empty").hidden = !!filtered.length;
  $("#count").textContent = filtered.length
    ? "Menampilkan " +
      (offset + 1) +
      "–" +
      Math.min(offset + 5, filtered.length) +
      " dari " +
      filtered.length +
      " peserta"
    : "0 peserta";
  document.querySelectorAll("[data-sort]").forEach((b) => {
    b.parentElement.removeAttribute("aria-sort");
    if (sort === b.dataset.sort)
      b.parentElement.setAttribute(
        "aria-sort",
        direction === 1 ? "ascending" : "descending",
      );
  });
  const nav = $("#pages");
  nav.replaceChildren();
  function add(i, title, label) {
    const b = document.createElement("button");
    b.textContent = title;
    b.setAttribute("aria-label", label);
    b.disabled = i < 1 || i > last;
    if (i === page) b.setAttribute("aria-current", "page");
    b.onclick = () => {
      page = i;
      results();
      $("#pages [aria-current]")?.focus({ preventScroll: true });
    };
    nav.append(b);
  }
  if (last > 1) {
    add(page - 1, "‹", "Halaman sebelumnya");
    for (let i = 1; i <= last; i++) {
      if (i === 1 || i === last || Math.abs(i - page) <= 1 || last <= 5)
        add(i, i, "Halaman " + i);
      else if (i === 2 || i === last - 1) nav.append("…");
    }
    add(page + 1, "›", "Halaman berikutnya");
  }
}
function filter(category) {
  active = category;
  $("#scope").value = category;
  document
    .querySelectorAll("#filters button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.scope === active));
  page = 1;
  renderCharts(cars, active, series);
  results();
}
async function init() {
  const read = async (name) => {
    const response = await fetch("/" + name + ".json");
    if (!response.ok) throw Error(name);
    return response.json();
  };
  [cars, photos, series] = await Promise.all([
    read("results"),
    read("photos"),
    read("laps"),
    document.fonts.load('700 16px "Inter Variable"'),
  ]);
  if (
    cars.length !== 62 ||
    cars.some((c) => series[c.number]?.length !== c.laps)
  )
    throw Error("Data tidak lengkap");
  $("#winners").innerHTML = cars
    .filter((c) => c.rank === 1)
    .map((c) => {
      const photoKey = c.number === "33" ? "winner-33" : c.number;
      const file =
        photoKey === c.number
          ? "/images/" + c.number + "-small.webp"
          : photos[photoKey].file;
      return (
        '<article><img loading="lazy" src="' +
        file +
        '" alt="' +
        c.model +
        " #" +
        c.number +
        ' di Le Mans 2026"><strong class="gold">' +
        c.class +
        "　/　#" +
        c.number +
        '</strong><h3><button data-winner="' +
        c.number +
        '">' +
        c.model +
        "</button></h3><p>" +
        c.team +
        "　•　" +
        c.laps +
        " putaran</p><small>" +
        credit(photoKey) +
        " · " +
        (photoKey === "winner-33" ? "Pekan balapan" : "Sesi uji coba") +
        "</small></article>"
      );
    })
    .join("");
  [...categories, ""].forEach((cat) => {
    if (cat) $("#scope").add(new Option(cat, cat));
    const button = document.createElement("button");
    button.dataset.scope = cat;
    button.textContent = cat || "Semua";
    button.onclick = () => filter(cat);
    $("#filters").append(button);
  });
  $("#scope").onchange = (e) => filter(e.target.value);
  $("#query").oninput = () => {
    page = 1;
    results();
  };
  $("#clear").onclick = () => {
    $("#query").value = "";
    filter("");
    $("#query").focus();
  };
  document.querySelectorAll("[data-sort]").forEach(
    (b) =>
      (b.onclick = () => {
        const key = b.dataset.sort;
        direction =
          key === sort ? -direction : ["laps", "pits"].includes(key) ? -1 : 1;
        sort = key;
        page = 1;
        results();
      }),
  );
  $("#winners").onclick = (e) => {
    const target = e.target.closest("[data-winner]");
    if (target) details(target.dataset.winner);
  };
  $("#entries").onclick = (e) => {
    const n = e.target.closest("button")?.dataset.car;
    if (n) details(n);
  };
  $("#close").onclick = () => $("dialog").close();
  $("dialog").onclick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      e.currentTarget.close();
  };
  $("#load").hidden = true;
  $("#app").hidden = false;
  carousel();
  filter(active);
}
init().catch(() => {
  $("#app").hidden = true;
  $("#load").hidden = false;
  $("#load").innerHTML =
    'Data balapan belum tersedia. <button class="link">Coba lagi</button>';
  $("#load button").onclick = () => location.reload();
});

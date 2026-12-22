import { renderCharts } from "./charts.js";

const $ = (s) => document.querySelector(s);
const categories = ["Hypercar", "LMP2", "LMGT3"];
let cars,
  photos,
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
const gap = (r) =>
  r.gap === "-" ? "—" : /^\d+\.\d+$/.test(r.gap) ? r.gap + " s" : r.gap;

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
      paused ? "Play slideshow" : "Pause slideshow",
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
    dot.setAttribute("aria-label", "Show " + image.alt);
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
  $("#category").textContent = "Car details　 /　 " + c.class;
  const img = p
    ? '<img alt="' + c.model + " #" + n + '" src="' + p.file + '">'
    : '<p class="no-photo">No verified, licensed Le Mans photo available for #' +
      n +
      '. <a href="https://www.fiawec.com/en/car/2026/' +
      n +
      '?race=4951">View the official entry ↗</a></p>';
  const stats = [
    ["Class position", c.classPosition ? "P" + c.classPosition : "RET"],
    ["Overall position", c.overall ? "P" + c.overall : "RET"],
    ["Total laps", c.laps],
    ["Gap to class winner", gap(c)],
    ["Best lap", c.best],
    ["Best lap number", c.bestLap],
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
    "　·　" +
    c.status +
    '</p><p class="drivers">' +
    c.drivers.join("　·　") +
    "</p><dl>" +
    stats
      .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>")
      .join("") +
    '</dl><small><a href="https://www.fiawec.com/en/race/summary/4951">FIA WEC results</a></small>' +
    (p ? "<small>Photo · " + p.session + " · " + credit(n) + "</small>" : "") +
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
    '">Le Mans 2026 livery guide (PDF) ↗</a></small>';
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
        (r.classPosition ?? "RET") +
        '<small class="compact-rank">' +
        (r.overall ? "P" + r.overall + " overall" : "") +
        "</small></td><td>#" +
        r.number +
        '</td><td data-num="#' +
        r.number +
        '"><span class="sr">#' +
        r.number +
        " </span>" +
        r.team +
        (scope ? "" : "<small>" + r.class + "</small>") +
        "</td><td>" +
        r.laps +
        "</td><td>" +
        gap(r) +
        "</td><td>" +
        r.best +
        "</td><td>" +
        (r.overall ?? "—") +
        '</td><td><button class="link" data-car="' +
        r.number +
        '" aria-label="Details for car ' +
        r.number +
        '">Details  ›</button></td></tr>',
    )
    .join("");
  $("#empty").hidden = !!filtered.length;
  $("#count").textContent = filtered.length
    ? "Showing " +
      (offset + 1) +
      "–" +
      Math.min(offset + 5, filtered.length) +
      " of " +
      filtered.length +
      " entries"
    : "0 entries";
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
    add(page - 1, "‹", "Previous page");
    for (let i = 1; i <= last; i++) {
      if (i === 1 || i === last || Math.abs(i - page) <= 1 || last <= 5)
        add(i, i, "Page " + i);
      else if (i === 2 || i === last - 1) nav.append("…");
    }
    add(page + 1, "›", "Next page");
  }
}
function filter(category) {
  if (category) active = category;
  $("#scope").value = category;
  document
    .querySelectorAll("#filters button")
    .forEach((b) => b.setAttribute("aria-pressed", b.textContent === active));
  page = 1;
  renderCharts(cars, active);
  results();
}
async function init() {
  const read = async (name) => {
    const response = await fetch("/" + name + ".json");
    if (!response.ok) throw Error(name);
    return response.json();
  };
  [cars, photos] = await Promise.all([
    read("results"),
    read("photos"),
    document.fonts.load('700 16px "Inter Variable"'),
  ]);
  if (cars.length !== 62) throw Error("Incomplete results");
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
        ' at Le Mans 2026"><strong class="gold">' +
        c.class +
        "　/　#" +
        c.number +
        "</strong><h3>" +
        c.model +
        "</h3><p>" +
        c.team +
        "　•　" +
        c.laps +
        " laps</p><small>" +
        credit(photoKey) +
        " · " +
        (photoKey === "winner-33" ? "Race week" : "Test day") +
        "</small></article>"
      );
    })
    .join("");
  categories.forEach((cat) => {
    $("#scope").add(new Option(cat, cat));
    const button = document.createElement("button");
    button.textContent = cat;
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
        direction = key === sort ? -direction : key === "laps" ? -1 : 1;
        sort = key;
        page = 1;
        results();
      }),
  );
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
    'Race data unavailable. <button class="link">Retry</button>';
  $("#load button").onclick = () => location.reload();
});

import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.SITE || "http://localhost:4173";
const folder =
  "deliverables/dashboard/" + (process.env.SITE ? "live" : "local");
fs.mkdirSync(folder, { recursive: true });
const cars = JSON.parse(fs.readFileSync("public/results.json")),
  photos = JSON.parse(fs.readFileSync("public/photos.json"));
const lapTimes = JSON.parse(fs.readFileSync("public/laps.json"));
const formatLap = (t) =>
  Math.floor(t / 60000) +
  ":" +
  String(Math.floor(t / 1000) % 60).padStart(2, "0") +
  "." +
  String(t % 1000).padStart(3, "0");
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 920 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push([m.text(), m.location().url]);
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.addInitScript(() => {
    window.marks = {};
    const proto = CanvasRenderingContext2D.prototype;
    for (const method of ["fillText", "arc", "clearRect"]) {
      const original = proto[method];
      proto[method] = function (...args) {
        const id = this.canvas.id;
        if (method === "clearRect") window.marks[id] = [];
        else (window.marks[id] ??= []).push([method, ...args]);
        return original.apply(this, args);
      };
    }
  });
  p.setDefaultTimeout(10000);
  await p.goto(base, { waitUntil: "networkidle" });
  const el = (s) => p.locator(s);
  const click = (s) => el(s).click();
  const snap = async (s, name) => {
    await p.mouse.move(0, 0);
    await el(s).screenshot({ path: folder + "/" + name + ".png" });
  };
  await el("#app").waitFor();
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  async function axe() {
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run({
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
        })
      ).violations.map((v) => [v.id, v.impact, v.nodes.map((n) => n.target)]),
    );
    console.log("axe", JSON.stringify(issues));
    errors.push(...issues);
  }
  await axe();
  for (const width of [320, 375, 740, 768, 1024, 1152, 1280, 1920, 1440]) {
    await p.setViewportSize({ width, height: width === 375 ? 812 : 920 });
    await p.waitForTimeout(210);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
    if ([375, 768, 1280, 1440, 1920].includes(width)) {
      await p.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll("img[src]")].map((i) => {
            i.loading = "eager";
            return i.decode();
          }),
        ),
      );
      await p.screenshot({
        path: folder + "/" + width + ".png",
        fullPage: true,
      });
    }
  }
  assert.deepEqual(
    await el("#winners h3").allTextContents(),
    cars.filter((c) => c.rank === 1).map((c) => c.model),
  );
  for (const c of cars.filter((c) => c.rank === 1)) {
    const img = el('#winners img[alt*="#' + c.number + ' "]');
    assert(
      (await img.getAttribute("src")).match(
        new RegExp("/(winner-)?" + c.number + "(-small)?[.]webp$"),
      ),
    );
  }
  await snap("#carousel", "hero");
  await snap(".champions", "winners");
  await snap("#analytics", "analytics");
  await snap("#results", "results");
  await click('[data-car="20"]');
  await el("dialog img").evaluate((i) => i.decode());
  await axe();
  await snap("dialog", "detail");
  await p.screenshot({ path: folder + "/modal.png" });
  await p.keyboard.press("Escape");
  assert(
    await el('[data-car="20"]').evaluate((b) => b === document.activeElement),
  );
  for (const cat of ["Hypercar", "LMP2", "LMGT3"]) {
    await click('#filters button:text-is("' + cat + '")');
    const list = cars.filter((c) => c.class === cat);
    assert.equal(await el("#scope").inputValue(), cat);
    assert(
      (await el("#count").innerText()).includes("dari " + list.length + " "),
    );
    await p.waitForTimeout(200);
    const marks = await p.evaluate(() => window.marks);
    assert.equal(await el("canvas").count(), 4);
    assert.equal(await el("#first option").count(), list.length);
    assert.equal(await el("#second option").count(), list.length);
    assert(
      (await el("#status").getAttribute("aria-label")).includes(
        "Terklasifikasi " + list.filter((c) => c.overall).length + " mobil",
      ),
    );
    assert.equal(marks.trend.filter((a) => a[0] === "arc").length, 100);
    assert(
      !marks.scatter.some(
        (a) => a[0] === "fillText" && /^\d+:\d+\./.test(String(a[1])),
      ),
    );
    assert.equal(
      marks.scatter.filter((a) => a[0] === "arc").length,
      list.length,
    );
    assert.deepEqual(
      marks.laps
        .filter((a) => a[0] === "fillText")
        .slice(-8)
        .map((a) => a[1]),
      list.slice(0, 8).map((c) => c.laps),
    );
    assert(
      (await el("#scatterText").innerText()).includes(
        [...list].sort((a, b) => a.seconds - b.seconds)[0].best,
      ),
    );
    for (const id of ["laps", "trend", "status", "scatter"]) {
      const canvas = el("#" + id);
      if (cat === "Hypercar") await snap("article:has(#" + id + ")", id);
      await canvas.scrollIntoViewIfNeeded();
      await p.mouse.move(0, 0);
      const box = await canvas.boundingBox();
      const mark = marks[id].find((a) => a[0] === "arc");
      let [x, y] = mark ? mark.slice(1, 3) : [box.width * 0.7, 20];
      if (id === "status") {
        x = box.width / 2 + Math.min(box.width, box.height) * 0.41;
        y = box.height / 2;
      }
      if (id === "trend") ((x = box.width / 2), (y = box.height / 2));
      for (const action of ["hover", "tap"]) {
        if (action === "hover") await p.mouse.move(box.x + x, box.y + y);
        else await p.touchscreen.tap(box.x + x, box.y + y);
        await p.waitForTimeout(150);
        const vals = await p.evaluate(
          (id) =>
            window.marks[id]
              .filter((a) => a[0] === "fillText")
              .map((a) => String(a[1])),
          id,
        );
        const token = {
          laps: "terbanyak",
          trend: "Putaran ke-",
          status: "%",
          scatter: "putaran ke-",
        }[id];
        assert(
          vals.some((v) => v.includes(token)),
          [cat, id, action, vals.slice(-5)].join(" "),
        );
        await p.mouse.move(0, 0);
      }
    }
    await click('[data-field="pits"]');
    assert(
      (await el("#laps").getAttribute("aria-label")).includes(
        Math.max(...list.map((r) => r.pits)) + " pit stop",
      ),
    );
    await click("#expand");
    assert(
      (await el("#laps").getAttribute("aria-label")).includes(
        "#" + list.at(-1).number + " ",
      ),
    );
    await click("#expand");
    await click('[data-field="laps"]');
    await el("#second").selectOption("");
    await el("#period").selectOption("0");
    assert.equal(await el("#lapRows tbody tr").count(), list[0].laps);
    await el("#first").selectOption(list.at(-1).number);
    await el("#second").selectOption(list[0].number);
    await el("#period").selectOption("0");
    await click(".charts details summary");
    assert.equal(
      await el("#lapRows tbody tr:last-child td:last-child").textContent(),
      formatLap(lapTimes[list[0].number].at(-1)),
    );
    await click(".charts details summary");
    console.log(cat, "charts and tooltips OK");
  }
  await el("#scope").selectOption("");
  assert((await el("#status").getAttribute("aria-label")).includes("49 mobil"));
  assert.equal(await el("#first option").count(), 62);
  await click('[data-field="pits"]');
  await click("#expand");
  assert.equal(
    await el("#laps").evaluate(
      (n) => n.getAttribute("aria-label").split("pit stop").length - 1,
    ),
    62,
  );
  await click("#expand");
  await click('[data-field="laps"]');
  await click(".guide summary");
  assert(await el(".guide p").first().isVisible());
  await click(".guide summary");
  await el("#first").selectOption("343");
  assert.equal(await el("#second option").count(), 19);
  const checked = await p.evaluate(() => {
    const choose = (id, val) => {
      const n = document.getElementById(id);
      n.value = val;
      n.dispatchEvent(new Event("change"));
    };
    const all = {};
    for (const o of Array.from(document.getElementById("first").options)) {
      choose("first", o.value);
      choose("second", "");
      choose("period", "0");
      all[o.value] = Array.from(
        document.querySelectorAll("#lapRows tbody tr"),
        (r) => r.cells[1].textContent,
      );
    }
    return all;
  });
  for (const c of cars)
    assert.deepEqual(
      checked[c.number],
      lapTimes[c.number].map(formatLap),
      c.number,
    );
  console.log("Checked all 20,163 lap readings");
  for (const w of [7, 43, 33]) {
    await click('[data-winner="' + w + '"]');
    assert((await el("#carTitle").innerText()).includes("#" + w));
    await click("#close");
  }
  await el("#query").fill("no-such-car-987");
  assert(await el("#empty").isVisible());
  await click("#clear");
  for (const term of ["LMP2", "Toyota Racing", "Valkyrie"]) {
    await el("#query").fill(term);
    assert(
      (await el("#count").innerText()).includes(
        "dari " + (term === "LMP2" ? 19 : 2) + " ",
      ),
    );
  }
  for (const r of cars) {
    await el("#query").fill("#" + r.number);
    assert.equal(await el("[data-car]").count(), 1);
    await click('[data-car="' + r.number + '"]');
    const body = await el("dialog").innerText();
    for (const part of [
      r.model,
      r.status === "Retired" ? "Tidak finis" : "Terklasifikasi",
      r.team,
      String(r.laps),
      r.best,
      ...r.drivers,
    ])
      assert(body.includes(part), part);
    const fields = await el("dialog dd").allTextContents();
    assert.deepEqual(fields, [
      r.classPosition ? "P" + r.classPosition : "—",
      r.overall ? "P" + r.overall : "—",
      String(r.laps),
      r.gap === "-"
        ? "—"
        : /^\d+\.\d+$/.test(r.gap)
          ? r.gap.replace(".", ",") + " dtk"
          : r.gap.replace(/ Laps?$/, " putaran"),
      r.best,
      String(r.bestLap),
      String(r.pits),
      r.status === "Retired" ? "Tidak finis" : "Terklasifikasi",
    ]);
    if (photos[r.number]) {
      const width = await el("dialog img").evaluate(async (i) => {
        await i.decode();
        return i.naturalWidth;
      });
      const minimum = ["13", "14", "25", "37", "61"].includes(r.number)
        ? 1024
        : 1280;
      assert(width >= minimum, r.number + " " + width);
      assert(body.includes(photos[r.number].session));
    } else {
      assert(await el(".no-photo").isVisible());
      assert.equal(
        await el(".no-photo a").getAttribute("href"),
        "https://www.fiawec.com/en/car/2026/" + r.number + "?race=4951",
      );
    }
    await p.keyboard.press("Escape");
  }
  console.log("62 searches and dialogs OK");
  await el("#query").fill("");
  for (const [key, order] of [
    ["rank", -1],
    ["rank", 1],
    ["overall", 1],
    ["overall", -1],
    ["laps", -1],
    ["laps", 1],
    ["seconds", 1],
    ["seconds", -1],
    ["pits", -1],
    ["pits", 1],
  ]) {
    await click('[data-sort="' + key + '"]');
    const prop = key === "rank" ? "classPosition" : key;
    const expected = [...cars].sort((a, b) => {
      if (a[prop] === null || b[prop] === null)
        return a.overallOrder - b.overallOrder;
      return order * (a[prop] - b[prop]) || a.overallOrder - b.overallOrder;
    });
    assert.deepEqual(
      await el("[data-car]").evaluateAll((bs) => bs.map((b) => b.dataset.car)),
      expected.slice(0, 5).map((c) => c.number),
    );
  }
  const ids = new Set();
  for (let page = 1; page <= 13; page++) {
    if (page > 1) await click('[aria-label="Halaman berikutnya"]');
    for (const n of await el("[data-car]").evaluateAll((bs) =>
      bs.map((b) => b.dataset.car),
    ))
      ids.add(n);
  }
  assert.equal(ids.size, 62);
  await click('[aria-label="Halaman sebelumnya"]');
  for (const s of [
    ".cta",
    'header a[href="#results"]',
    'header a[href="#analytics"]',
    'header nav a[href="#overview"]',
  ]) {
    await click(s);
    assert(p.url().endsWith(await el(s).getAttribute("href")));
  }
  await click("#next");
  assert((await el("#caption").innerText()).includes("2025"));
  await click("#prev");
  assert((await el("#caption").innerText()).includes("#15"));
  await click("#dots button:last-child");
  assert((await el("#caption").innerText()).includes("#91"));
  await p.keyboard.press("ArrowRight");
  assert((await el("#caption").innerText()).includes("#15"));
  await p.evaluate(() => {
    const stage = document.querySelector(".stage");
    for (const [type, clientX] of [
      ["touchstart", 265],
      ["touchend", 40],
    ]) {
      const touch = new Touch({
        identifier: 1,
        target: stage,
        clientX,
        clientY: 200,
      });
      stage.dispatchEvent(
        new TouchEvent(type, {
          touches: [touch],
          changedTouches: [touch],
          bubbles: true,
        }),
      );
    }
  });
  assert((await el("#caption").innerText()).includes("2025"));
  await p.mouse.move(0, 0);
  await click("#pause");
  await p.mouse.move(0, 0);
  await p.waitForFunction(
    () => document.querySelector("#caption").innerText.includes("#91"),
    null,
    { timeout: 8000 },
  );
  await click("#pause");
  await p.mouse.move(0, 0);
  await p.waitForTimeout(6200);
  assert((await el("#caption").innerText()).includes("#91"));
  await p.setViewportSize({ width: 320, height: 690 });
  await el("#scope").selectOption("LMP2");
  await p.waitForTimeout(350);
  await snap("#analytics", "320-LMP2");
  await click('[data-sort="rank"]');
  await click('[data-car="43"]');
  await el("dialog img").evaluate((i) => i.decode());
  await snap("dialog", "320-modal");
  await click("#close");
  await el("#scope").selectOption("");
  await p.waitForTimeout(350);
  await snap("#results", "320-table");
  await axe();
  await click('footer a[href="/credits.html"]');
  assert.equal(await el("li").count(), Object.keys(photos).length);
  assert.deepEqual(errors, []);
  console.log(
    base,
    "PASS · sort, pages, navigation, carousel, credits, no console or HTTP errors",
  );
} finally {
  await browser.close();
}

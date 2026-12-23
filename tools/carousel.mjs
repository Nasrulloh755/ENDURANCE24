import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const url = process.env.SITE || "http://localhost:4173";
const out = "deliverables/dashboard/" + (process.env.SITE ? "live" : "local");
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 920 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.addInitScript(() => {
    window.measure = { slides: [], lcp: 0, shift: 0 };
    new PerformanceObserver((l) => {
      window.measure.lcp = l.getEntries().at(-1).startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries())
        if (!e.hadRecentInput) window.measure.shift += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    new MutationObserver(() => {
      const current = document.querySelector("#photos .current");
      if (!current || current.src === window.measure.slides.at(-1)?.src) return;
      const { x, y, width, height } = document
        .querySelector("h1")
        .getBoundingClientRect();
      window.measure.slides.push({
        src: current.src,
        time: performance.now(),
        x,
        y,
        width,
        height,
      });
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
  await page.goto(url);
  // Do not move the pointer or click. Observe an entire automatic cycle.
  for (let i = 0; i < 4; i++) {
    await page.waitForFunction((n) => window.measure.slides.length > n, i, {
      timeout: 10000,
    });
    await page.waitForTimeout(1150);
    if (i < 3)
      await page.screenshot({ path: out + "/slide-" + (i + 1) + ".png" });
    if (i === 0)
      console.log(
        "First view",
        await page.evaluate(() => ({
          lcpMs: Math.round(window.measure.lcp),
          layoutShift: window.measure.shift,
          transferred: performance
            .getEntriesByType("resource")
            .reduce((s, r) => s + r.transferSize, 0),
        })),
      );
  }
  const { slides, shift } = await page.evaluate(() => window.measure);
  const expected = ["15", "51", "91", "15"];
  for (const [i, { src, time, x, y, width, height }] of slides.entries()) {
    assert(src.endsWith("/hero-" + expected[i] + ".webp"));
    if (i) assert(Math.abs(time - slides[i - 1].time - 6000) < 500);
    const first = slides[0];
    assert.deepEqual(
      [x, y, width, height],
      [first.x, first.y, first.width, first.height],
    );
  }
  console.log(
    "Autoplay ms",
    slides.map((s) => Math.round(s.time - slides[0].time)),
    "layout shift",
    shift,
  );
  await page.locator("#prev").click();
  await page.waitForTimeout(350);
  assert.equal(
    await page
      .locator("#photos img")
      .evaluateAll(
        (nodes) =>
          nodes.filter(
            (i) =>
              +getComputedStyle(i).opacity > 0 &&
              +getComputedStyle(i).opacity < 1,
          ).length,
      ),
    2,
  );
  await page.waitForFunction(
    () =>
      document.querySelector("#photos .current").src.endsWith("hero-15.webp"),
    null,
    { timeout: 7500 },
  );
  await page.locator("#pause").click();
  await page.locator("#filters button").nth(2).click();
  await page.waitForTimeout(1000);
  await page.locator("#analytics").screenshot({ path: out + "/LMGT3.png" });
  await page.locator("#filters button").nth(1).click();
  await page.waitForTimeout(900);
  await page.locator("#analytics").screenshot({ path: out + "/LMP2.png" });
  assert.deepEqual(errors, []);
  console.log("Continuous carousel, manual restart and crossfade passed");
} finally {
  await browser.close();
}

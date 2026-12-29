import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const artifactsDir = "/opt/cursor/artifacts/cookie-banner";
mkdirSync(artifactsDir, { recursive: true });

const server = createServer((req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  const file = join(root, path.replace(/^\//, ""));
  try {
    const body = readFileSync(file);
    const types = {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
    };
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  headless: true,
});
const page = await browser.newPage();
const widths = [360, 390, 485, 600, 767, 1366];
const report = {};

for (const w of widths) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.removeItem("pa_analytics_notice_v1");
    localStorage.removeItem("pa_analytics_consent_v1");
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#cookie-consent", { state: "visible" });

  const metrics = await page.evaluate(() => {
    const banner = document.getElementById("cookie-consent");
    const decline = document.getElementById("cookie-consent-decline");
    const accept = document.getElementById("cookie-consent-accept");
    const bRect = banner.getBoundingClientRect();
    const dRect = decline.getBoundingClientRect();
    const aRect = accept.getBoundingClientRect();
    const gap =
      dRect.right <= aRect.left
        ? aRect.left - dRect.right
        : dRect.left - aRect.right;
    const insideBanner = (r) =>
      r.top >= bRect.top - 0.5 &&
      r.bottom <= bRect.bottom + 0.5 &&
      r.left >= bRect.left - 0.5 &&
      r.right <= bRect.right + 0.5;
    const vh = window.innerHeight;
    const inViewport = (r) => r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= window.innerWidth;
    return {
      offsetHeight: banner.offsetHeight,
      clientHeight: banner.clientHeight,
      scrollHeight: banner.scrollHeight,
      noClip: banner.scrollHeight <= banner.clientHeight + 1,
      declineHeight: dRect.height,
      acceptHeight: aRect.height,
      gapPx: Math.max(0, gap),
      declineInsideBanner: insideBanner(dRect),
      acceptInsideBanner: insideBanner(aRect),
      declineInViewport: inViewport(dRect),
      acceptInViewport: inViewport(aRect),
      shortTextVisible: !!banner.querySelector(".cookie-consent__text-short")?.offsetParent,
      fullTextVisible: window.getComputedStyle(banner.querySelector(".cookie-consent__text-full")).display !== "none",
    };
  });

  await page.screenshot({
    path: join(artifactsDir, `cookie-banner-${w}px.png`),
    fullPage: false,
  });

  await page.click("#cookie-consent-accept");
  await page.waitForSelector("#cookie-consent", { state: "hidden" });
  const dismissed = await page.evaluate(() => {
    const b = document.getElementById("cookie-consent");
    return !b || b.hidden === true;
  });

  report[w] = { ...metrics, dismissOnAccept: dismissed };
}

await browser.close();
server.close();

console.log(JSON.stringify({ cookieBanner: report, screenshots: artifactsDir }, null, 2));
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));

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
const widths = [390, 485, 600, 767];
const heights = {};

for (const w of widths) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.goto(`${base}/index.html`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("pa_analytics_notice_v1");
    localStorage.removeItem("pa_analytics_consent_v1");
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("#cookie-consent", { state: "visible" });
  heights[w] = await page.locator("#cookie-consent").evaluate((el) => el.offsetHeight);
}

await browser.close();
server.close();

console.log(JSON.stringify({ cookieBannerHeightPx: heights }, null, 2));
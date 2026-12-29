import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const artifactsDir = "/opt/cursor/artifacts/consent-checkbox";
mkdirSync(artifactsDir, { recursive: true });

const pages = [
  { path: "/index.html", slug: "index" },
  { path: "/chek-list-magazina.html", slug: "chek-list" },
  { path: "/operations-director.html", slug: "operations-director" },
  { path: "/audit-biznes-processov.html", slug: "audit" },
  { path: "/upakovka-franshizy.html", slug: "upakovka" },
  { path: "/zapusk-darkstora.html", slug: "darkstor" },
];
const widths = [360, 390, 485, 767, 1366];

function measureConsentLabel() {
  const label = document.querySelector('label.check input[name="consent"]')?.closest("label.check");
  if (!label) return { missing: true };
  const cb = label.querySelector('input[type="checkbox"]');
  const textSpan = label.querySelector("span:not(.field-error)");
  const err = label.querySelector(".field-error");
  const labelRect = label.getBoundingClientRect();
  const cbRect = cb.getBoundingClientRect();
  const textRect = textSpan.getBoundingClientRect();
  const firstLineBottom =
    textRect.top + parseFloat(window.getComputedStyle(textSpan).lineHeight || "20");
  const verticalOverlapFirstLine =
    cbRect.bottom > textRect.top + 1 && cbRect.top < firstLineBottom - 1;
  const out = {
    checkboxRightOfText: cbRect.right <= textRect.left + 1,
    verticalOverlapFirstLine,
    checkboxSize: Math.min(cbRect.width, cbRect.height),
    labelDisplay: window.getComputedStyle(label).display,
    textWidthRatio: labelRect.width > 0 ? textRect.width / labelRect.width : 0,
    minTouch: Math.min(cbRect.width, cbRect.height) >= 23.5,
  };
  if (err && !err.hidden) {
    const errRect = err.getBoundingClientRect();
    out.errorVisible = true;
    out.errorBelowText = errRect.top >= textRect.bottom - 2;
    out.noErrorOverlapText = errRect.top >= textRect.bottom - 2;
    out.textWidthOk = out.textWidthRatio >= 0.6;
  } else {
    out.errorVisible = false;
  }
  return out;
}

const server = createServer((req, res) => {
  let path = req.url.split("?")[0];
  const file = join(root, path.replace(/^\//, ""));
  try {
    const body = readFileSync(file);
    const types = {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
      ".php": "application/x-httpd-php",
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
await page.route("**/api/lead.php", (route) => route.abort("failed"));

const report = {};

for (const { path, slug } of pages) {
  report[slug] = { normal: {}, error: {} };
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 900 });
    const url = `${base}${path}#contact`;
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const form = page.locator("form[data-lead-form]");
    await form.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});

    report[slug].normal[w] = await page.evaluate(measureConsentLabel);

    await form.locator('button[type="submit"]').click();
    await page.waitForFunction(
      () => {
        const err = document.querySelector('label.check .field-error');
        return err && !err.hidden && err.textContent.includes("согласие");
      },
      { timeout: 5000 }
    ).catch(() => {});

    report[slug].error[w] = await page.evaluate(measureConsentLabel);

    if ((w === 390 || w === 1366) && slug === "index") {
      await page.screenshot({
        path: join(artifactsDir, `error-${slug}-${w}px.png`),
        fullPage: false,
      });
    }
    if ((w === 390 || w === 1366) && slug === "chek-list") {
      await page.screenshot({
        path: join(artifactsDir, `error-${slug}-${w}px.png`),
        fullPage: false,
      });
    }
  }
}

await browser.close();
server.close();

console.log(JSON.stringify({ consentCheckbox: report, screenshots: artifactsDir }, null, 2));
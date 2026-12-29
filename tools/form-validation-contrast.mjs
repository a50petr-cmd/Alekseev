import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const artifactsDir = "/opt/cursor/artifacts/form-errors";
mkdirSync(artifactsDir, { recursive: true });

const pages = [
  { path: "/index.html", slug: "index", formBg: "form-card" },
  { path: "/chek-list-magazina.html", slug: "chek-list", formBg: "lead-band" },
  { path: "/operations-director.html", slug: "operations-director", formBg: "lead-band" },
  { path: "/audit-biznes-processov.html", slug: "audit", formBg: "lead-band" },
  { path: "/upakovka-franshizy.html", slug: "upakovka", formBg: "lead-band" },
  { path: "/zapusk-darkstora.html", slug: "darkstor", formBg: "lead-band" },
];
const widths = [360, 390, 767, 1366];

function parseRgb(c) {
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function luminance([r, g, b]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(fg, bg) {
  const L1 = luminance(parseRgb(fg));
  const L2 = luminance(parseRgb(bg));
  const hi = Math.max(L1, L2);
  const lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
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
    };
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  headless: true,
});
const page = await browser.newPage();
await page.route("**/api/**", (route) => route.abort("failed"));

const report = {};

for (const { path, slug, formBg } of pages) {
  report[slug] = {};
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(`${base}${path}#contact`, { waitUntil: "domcontentloaded" });
    const form = page.locator("form[data-lead-form]");
    await form.waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
    await form.locator('button[type="submit"]').click();
    await page.waitForTimeout(300);

    const metrics = await page.evaluate(({ formBg }) => {
      const formEl = document.querySelector("form[data-lead-form]");
      const err =
        formEl?.querySelector(".field-error:not([hidden])") ||
        formEl?.querySelector(".lead-form-contact-error:not([hidden])");
      const scrollOk = document.documentElement.scrollWidth <= window.innerWidth;
      if (!err) return { scrollOk, errorMissing: true };
      const card = formEl.closest(".form-card") || formEl.closest(".lead-band") || formEl;
      const errStyle = getComputedStyle(err);
      const bgStyle = getComputedStyle(card);
      return {
        scrollOk,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        errorColor: errStyle.color,
        backgroundColor: bgStyle.backgroundColor,
        formContext: formBg,
      };
    }, { formBg });

    if (metrics.errorColor && metrics.backgroundColor) {
      metrics.contrastRatio = Math.round(contrast(metrics.errorColor, metrics.backgroundColor) * 100) / 100;
      metrics.contrastOk = metrics.contrastRatio >= 4.5;
    }

    if (slug === "index" && w === 390) {
      await page.screenshot({ path: join(artifactsDir, "index-errors-390.png") });
    }

    report[slug][w] = metrics;
  }
}

await browser.close();
server.close();

console.log(JSON.stringify({ formValidation: report, screenshots: artifactsDir }, null, 2));
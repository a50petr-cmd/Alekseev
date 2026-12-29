import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));

function countPdfPages(buf) {
  const text = buf.toString("latin1");
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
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
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  headless: true,
});
const page = await browser.newPage();
await page.goto(`${base}/chek-list-magazina.html`, { waitUntil: "domcontentloaded" });

const modes = [
  {
    name: "preferCSSPageSize",
    options: { format: "A4", preferCSSPageSize: true, printBackground: true },
  },
  {
    name: "chromeDefaultMargins",
    options: {
      format: "A4",
      printBackground: true,
      margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
    },
  },
  {
    name: "headerFooter",
    options: {
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate:
        '<div style="font-size:8px;width:100%;text-align:center;"><span class="pageNumber"></span>/<span class="totalPages"></span></div>',
      margin: { top: "15mm", right: "10mm", bottom: "15mm", left: "10mm" },
    },
  },
];

const results = {};
for (const mode of modes) {
  const pdf = await page.pdf(mode.options);
  results[mode.name] = countPdfPages(pdf);
}

await browser.close();
server.close();

console.log(JSON.stringify({ checklistPdfPages: results }, null, 2));
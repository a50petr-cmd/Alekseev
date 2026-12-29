import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const expected = "+7 (999) 123-45-67";

const server = createServer((req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/chek-list-magazina.html";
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

const phoneSel = 'input[name="phone"]';
await page.locator(phoneSel).scrollIntoViewIfNeeded();

const typeCases = ["+79991234567", "89991234567", "9991234567"];
let failed = 0;

for (const raw of typeCases) {
  const input = page.locator(phoneSel);
  await input.fill("");
  await input.pressSequentially(raw, { delay: 15 });
  const val = await input.inputValue();
  if (val !== expected) {
    console.error("TYPE FAIL", raw, "=>", val);
    failed++;
  } else {
    console.log("TYPE OK", raw);
  }
}

const fillCases = ["+7 999 123-45-67", "8 (999) 123 45 67"];
for (const raw of fillCases) {
  const input = page.locator(phoneSel);
  await input.fill("");
  await input.fill(raw);
  await input.blur();
  const val = await input.inputValue();
  if (val !== expected) {
    console.error("FILL FAIL", raw, "=>", val);
    failed++;
  } else {
    console.log("FILL OK", raw);
  }
}

await page.locator(phoneSel).fill(expected);
await page.locator(phoneSel).click();
for (let i = 0; i < 4; i++) {
  await page.keyboard.press("Backspace");
}
const partial = await page.locator(phoneSel).inputValue();
if (!partial || partial === expected) {
  console.error("BACKSPACE FAIL stuck?", partial);
  failed++;
} else {
  console.log("BACKSPACE OK partial:", partial);
}

// Audit prefill after reload
await page.goto(`${base}/chek-list-magazina.html`, { waitUntil: "load" });
await page.evaluate(() => {
  const audit = new Array(20).fill(null);
  audit[0] = 2;
  audit[1] = 1;
  localStorage.setItem("pa_express_audit_v1", JSON.stringify(audit));
  localStorage.setItem("pa_checklist_v1", JSON.stringify([1, 1, 0]));
});
await page.reload({ waitUntil: "load" });
const task = await page.locator('textarea[name="task"]').inputValue();
const diag = await page.locator('input[name="diagnostics"]').inputValue();
if (!task.includes("Экспресс-аудит") || !task.includes("Чек-лист")) {
  console.error("PREFILL FAIL task:", task.slice(0, 120));
  failed++;
} else {
  console.log("PREFILL OK audit+checklist in task");
}
if (!diag.includes("Экспресс-аудит") || !diag.includes("Чек-лист")) {
  console.error("PREFILL FAIL diagnostics:", diag);
  failed++;
} else {
  console.log("PREFILL OK diagnostics");
}

await browser.close();
server.close();

if (failed) process.exit(1);
console.log("Browser phone tests passed");
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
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

let failed = 0;

async function blurPhone() {
  await page.locator('input[name="name"]').click();
}

async function typeClickBlur(raw) {
  const input = page.locator(phoneSel);
  await input.click();
  await input.fill("");
  await page.keyboard.type(raw, { delay: 12 });
  await blurPhone();
  return input.inputValue();
}

const typeCases = [
  "+79991234567",
  "89991234567",
  "9991234567",
  "+7 999 123-45-67",
  "8 (999) 123 45 67",
];

for (const raw of typeCases) {
  const val = await typeClickBlur(raw);
  if (val !== expected) {
    console.error("TYPE+BLUR FAIL", raw, "=>", val);
    failed++;
  } else {
    console.log("TYPE+BLUR OK", raw);
  }
}

for (const raw of typeCases) {
  const input = page.locator(phoneSel);
  await input.click();
  await input.fill("");
  await input.fill(raw);
  await blurPhone();
  const val = await input.inputValue();
  if (val !== expected) {
    console.error("PASTE/FILL FAIL", raw, "=>", val);
    failed++;
  } else {
    console.log("PASTE/FILL OK", raw);
  }
}

await page.locator(phoneSel).click();
await page.locator(phoneSel).fill("12345");
await blurPhone();
const invalid = await page.locator(phoneSel).getAttribute("aria-invalid");
const errText = await page.locator(phoneSel).evaluate((el) => {
  const id = el.getAttribute("aria-describedby");
  if (!id) return "";
  const parts = id.split(/\s+/);
  for (const part of parts) {
    if (part.endsWith("-error")) {
      const node = document.getElementById(part);
      if (node && !node.hidden) return node.textContent || "";
    }
  }
  return "";
});
if (invalid !== "true" || !errText.includes("Проверьте номер")) {
  console.error("INVALID FAIL", { invalid, errText });
  failed++;
} else {
  console.log("INVALID OK 12345 -> error");
}

await page.locator(phoneSel).click();
await page.locator(phoneSel).fill(expected);
await page.locator(phoneSel).click();
for (let i = 0; i < 40; i++) {
  await page.keyboard.press("Backspace");
}
await blurPhone();
const afterBackspace = await page.locator(phoneSel).inputValue();
if (afterBackspace !== "") {
  console.error("BACKSPACE FAIL", JSON.stringify(afterBackspace));
  failed++;
} else {
  console.log("BACKSPACE OK field empty");
}

await browser.close();
server.close();

if (failed) process.exit(1);
console.log("Browser phone tests passed");
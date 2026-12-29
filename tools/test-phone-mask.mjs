/**
 * Unit checks for phone helpers (must match assets/js/lead-form.js).
 * Full char-by-char tests: node tools/phone-mask-browser.mjs
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../assets/js/lead-form.js", import.meta.url), "utf8");
const start = src.indexOf("function digitsOnly");
const end = src.indexOf("function isValidEmail");
if (start < 0 || end < 0) {
  console.error("Could not extract phone helpers from lead-form.js");
  process.exit(1);
}

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(src.slice(start, end), sandbox);

const { formatPhoneInput } = sandbox;
const expected = "+7 (999) 123-45-67";
const cases = [
  "+79991234567",
  "89991234567",
  "9991234567",
  "+7 (999) 123-45-67",
  "8 (999) 123 45 67",
  "+7 (79991234567)",
];

let failed = 0;
for (const input of cases) {
  const out = formatPhoneInput(input);
  if (out !== expected) {
    console.error("FAIL fill", JSON.stringify(input), "=>", out);
    failed++;
  }
}
if (failed) process.exit(1);
console.log("OK unit:", cases.length, "cases");
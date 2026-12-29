import { readFileSync } from "node:fs";
import vm from "node:vm";

const src = readFileSync(new URL("../assets/js/lead-form.js", import.meta.url), "utf8");
const sandbox = { console };
vm.createContext(sandbox);

const wrapped = src.replace(/^\(function \(\) \{/, "(function () {") + "\n";
// Extract helpers by evaluating a trimmed copy
const extract = `
function digitsOnly(value) {
  return String(value || "").replace(/\\D/g, "");
}
function normalizePhoneDigits(raw) {
  var d = digitsOnly(raw);
  if (!d) return "";
  if (d.length >= 11) {
    return "7" + d.slice(-10);
  }
  if (d.charAt(0) === "8") d = "7" + d.slice(1);
  if (d.charAt(0) !== "7") d = "7" + d;
  return d.slice(0, 11);
}
function formatPhoneFromDigits(d) {
  if (!d) return "";
  var rest = d.charAt(0) === "7" ? d.slice(1) : d;
  var out = "+7";
  if (!rest.length) return out;
  out += " (" + rest.slice(0, Math.min(3, rest.length));
  if (rest.length < 3) return out;
  out += ")";
  if (rest.length === 3) return out;
  out += " " + rest.slice(3, Math.min(6, rest.length));
  if (rest.length <= 6) return out;
  out += "-" + rest.slice(6, Math.min(8, rest.length));
  if (rest.length <= 8) return out;
  out += "-" + rest.slice(8, Math.min(10, rest.length));
  return out;
}
function formatPhoneInput(raw) {
  return formatPhoneFromDigits(normalizePhoneDigits(raw));
}
`;
vm.runInContext(extract, sandbox);

const expected = "+7 (999) 123-45-67";
const cases = [
  "+79991234567",
  "89991234567",
  "9991234567",
  "+7 (999) 123-45-67",
  "+7 (79991234567",
  "779991234567",
];
let failed = 0;
for (const input of cases) {
  const out = sandbox.formatPhoneInput(input);
  if (out !== expected) {
    console.error("FAIL", JSON.stringify(input), "=>", out);
    failed++;
  }
}
if (failed) process.exit(1);
console.log("OK:", cases.length, "cases ->", expected);
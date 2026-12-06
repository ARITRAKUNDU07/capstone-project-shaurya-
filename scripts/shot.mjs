// Dev helper: screenshots pages with the locally installed Chrome (headless).
// Usage: node scripts/shot.mjs <url> <outfile> [width] [height]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import path from "node:path";

const [url, out, w = "1280", h = "900"] = process.argv.slice(2);
if (!url || !out) {
  console.error("usage: node scripts/shot.mjs <url> <outfile> [width] [height]");
  process.exit(2);
}
mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: "networkidle" });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
await page.screenshot({ path: out, fullPage: true, caret: "initial" });
console.log(JSON.stringify({ title: await page.title(), horizontalOverflow: overflow, consoleErrors: errors }));
await browser.close();

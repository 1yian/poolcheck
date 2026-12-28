import { chromium } from "playwright";
const browser = await chromium.launch({ channel: process.env.CHANNEL });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
await page.goto("http://127.0.0.1:5311", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Load an example draft" }).click();
await page.addStyleTag({ content: ".top nav, .roles { visibility: hidden } .roles { height: 0; margin: 0 } .lead { padding-top: 0 }" });
await page.waitForTimeout(800);
await page.screenshot({ path: "public/card.png" });
await browser.close();

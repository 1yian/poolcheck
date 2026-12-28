import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://127.0.0.1:5311";
mkdirSync("shots", { recursive: true });
const browser = await chromium.launch({ channel: process.env.CHANNEL });
const problems = [];
const say = (name, ok, detail = "") => {
  console.log(ok ? "ok  " : "FAIL", name, detail);
  if (!ok) problems.push(name);
};

for (const [label, viewport, scheme, touch] of [
  ["phone", { width: 390, height: 844 }, "dark", true],
  ["phone-light", { width: 360, height: 640 }, "light", true],
  ["tablet", { width: 820, height: 1180 }, "light", true],
  ["desktop", { width: 1440, height: 900 }, "light", false],
  ["desktop-dark", { width: 1920, height: 1080 }, "dark", false],
]) {
  const context = await browser.newContext({ viewport, colorScheme: scheme, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("requestfailed", (r) => r.failure()?.errorText !== "net::ERR_ABORTED" && errors.push(`${r.url()} ${r.failure()?.errorText}`));
  const shot = (name, fullPage = true) => page.screenshot({ path: `shots/${label}-${name}.png`, fullPage });
  const fits = async (name) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    say(`${label} ${name} no sideways scroll`, wide <= 0, wide > 0 ? `${wide}px` : "");
  };

  await page.goto(base, { waitUntil: "networkidle" });
  await shot("1-empty");
  await fits("empty");

  await page.getByRole("button", { name: "Your team top: pick a champion" }).click();
  await page.getByRole("searchbox").fill("kaisa");
  await page.waitForTimeout(400);
  await shot("2-picker", false);
  await page.getByRole("searchbox").fill("orn");
  await page.getByRole("searchbox").press("Enter");
  say(`${label} search and enter places a pick`, await page.getByRole("button", { name: "Your team top: Ornn. Change" }).isVisible());
  await page.getByRole("button", { name: "Enemy top: pick a champion" }).click();
  say(`${label} taken champion is locked`, await page.getByRole("dialog").getByRole("button", { name: "Ornn" }).first().isDisabled());
  await page.keyboard.press("Escape");
  say(`${label} escape closes the picker`, (await page.getByRole("dialog").count()) === 0);
  await page.getByRole("button", { name: "Clear board" }).click();

  await page.getByRole("button", { name: "Load an example draft" }).click();
  await page.waitForLoadState("networkidle");
  await shot("3-example");
  await fits("example");
  say(`${label} pool lists four mids`, (await page.locator(".pool > ul > li").count()) === 4);
  const row = page.locator(".pool li").filter({ hasText: "Orianna" });
  await row.getByRole("button", { name: "Try on board" }).click();
  say(`${label} pool pick lands on the board`, await page.getByRole("button", { name: "Your team mid: Orianna. Change" }).isVisible());
  await page.getByRole("button", { name: "Save this draft" }).click();
  await page.getByRole("button", { name: "Won", exact: true }).click();
  say(`${label} own record appears`, await row.getByText("You: 1 won, 0 lost into Azir").isVisible());
  await page.waitForLoadState("networkidle");
  await shot("4-full");
  await fits("full");
  await page.reload({ waitUntil: "networkidle" });
  say(`${label} survives a reload`, await row.getByText("You: 1 won, 0 lost into Azir").isVisible());
  const link = await page.evaluate(async () => {
    let copied = "";
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => void (copied = t) }, configurable: true });
    [...document.querySelectorAll("button")].find((b) => b.textContent === "Copy link").click();
    return copied;
  });
  const other = await browser.newContext();
  const friend = await other.newPage();
  await friend.goto(link.replace(/^https?:\/\/[^/]+/, base), { waitUntil: "networkidle" });
  say(`${label} shared link opens the same draft`, await friend.getByRole("button", { name: "Your team mid: Orianna. Change" }).isVisible(), link);
  await other.close();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.waitForLoadState("networkidle");
  await shot("5-pool-picker", false);
  await page.getByRole("button", { name: "Done" }).click();

  for (const path of ["ranked", "method", "terms", "privacy"]) {
    await page.goto(`${base}/${path}/`, { waitUntil: "networkidle" });
    await shot(`6-${path}`);
    await fits(path);
    say(`${label} ${path} carries the Riot notice`, await page.getByText("Poolcheck is not endorsed by Riot Games and does not reflect").isVisible());
  }
  say(`${label} no console or network errors`, errors.length === 0, errors.join(" | ").slice(0, 300));
  await context.close();
}
await browser.close();
console.log(problems.length ? `${problems.length} problems` : "all good");
process.exit(problems.length ? 1 : 0);

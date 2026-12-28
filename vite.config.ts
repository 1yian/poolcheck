import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";

const pages = ["", "method", "ranked", "terms", "privacy"];

const links = [
  ["/", "Draft"],
  ["/ranked/", "Ranked numbers"],
  ["/method/", "How it works"],
];

const header = (path: string) => `<header class="top"><a class="mark" href="/"><img src="/favicon.svg" alt="" width="26" height="26">Poolcheck</a><nav aria-label="Pages">${links
  .map(([href, name]) => `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${name}</a>`)
  .join("")}</nav></header>`;

const footer = `<footer class="foot"><p>Poolcheck is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p><p>Pro game records come from <a href="https://lol.fandom.com">Leaguepedia</a>, <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p><p><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a><a href="https://github.com/1yian/poolcheck/issues">Contact</a></p></footer>`;

const day = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const frame = (): Plugin => ({
  name: "frame",
  transformIndexHtml(html, { path }) {
    const meta = JSON.parse(readFileSync(resolve(import.meta.dirname, "src/data/meta.json"), "utf8"));
    return html
      .replace("<!--header-->", header(path.replace("index.html", "")))
      .replace("<!--footer-->", footer)
      .replaceAll("%GAMES%", meta.games.toLocaleString("en-US"))
      .replaceAll("%FROM%", day(meta.from))
      .replaceAll("%TO%", day(meta.to))
      .replaceAll("%PATCH%", meta.version.split(".").slice(0, 2).join("."));
  },
});

export default defineConfig({
  plugins: [preact(), frame()],
  build: { rollupOptions: { input: pages.map((p) => resolve(import.meta.dirname, p, "index.html")) } },
});

import { readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const web = resolve(import.meta.dirname, "..");
const { chromium } = createRequire(resolve(web, "../../axolotl/package.json"))("playwright-core");
const url = process.env.GITDB_WEB_URL || "http://localhost:4180/gitdb";

const icon = `data:image/svg+xml;base64,${readFileSync(join(web, "public/icon.svg")).toString("base64")}`;
const font = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Apple SD Gothic Neo", "Pretendard", system-ui, sans-serif`;
const mono = `ui-monospace, SFMono-Regular, Menlo, monospace`;
const base = `*{margin:0;box-sizing:border-box}html,body{width:100%;height:100%}body{font-family:${font};-webkit-font-smoothing:antialiased}`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

async function still(width, height, body, out, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head>${body}</html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(web, out), omitBackground: transparent });
  await page.close();
}

const darkIcon = `data:image/svg+xml;base64,${Buffer.from(readFileSync(join(web, "public/icon.svg"), "utf8").replace(".r{fill:#151514}", ".r{fill:#efede6}").replace("fill=\"#fff\"", "fill=\"#151514\"").replace("fill=\"#fff\"", "fill=\"#151514\"")).toString("base64")}`;
await still(32, 32, `<body style="display:grid;place-items:center"><img src="${icon}" style="width:28px"></body>`, "public/icon-32.png", true);
await still(180, 180, `<body style="display:grid;place-items:center;background:#151514"><img src="${darkIcon}" style="width:112px"></body>`, "public/icon-180.png");

async function shoot(scheme, lang) {
  const ctx = await browser.newContext({ viewport: { width: 1240, height: 1000 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await ctx.addInitScript(([mode, lang]) => {
    localStorage.setItem("axolotl-prefs", JSON.stringify({ state: { mode, lang }, version: 0 }));
    localStorage.setItem("axolotl-consent", JSON.stringify({ state: { choice: "reject" }, version: 0 }));
  }, [scheme, lang]);
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector("vite-error-overlay")?.remove());
  await page.addStyleTag({ content: "#top .lede, #top .install, #top .links, #top .d-sub { display: none !important } #top .hero-log { margin-top: 36px !important } .top { display: none !important }" });
  await page.waitForTimeout(300);
  const box = await page.locator("#top").boundingBox();
  const path = join(web, `.shot-${scheme}-${lang}.png`);
  const width = 1180;
  await page.screenshot({ path, fullPage: true, clip: { x: box.x - 10, y: box.y - 26, width, height: Math.round((width * 700) / 1080) } });
  await ctx.close();
  return path;
}

for (const scheme of ["light", "dark"]) {
  const shot = await shoot(scheme, "en");
  execFileSync("cwebp", ["-quiet", "-q", "86", "-resize", "2160", "1400", shot, "-o", join(web, `public/card-${scheme}.webp`)]);
  rmSync(shot);
}

await still(
  1200,
  630,
  `<body style="background:#0c0c0b;color:#e9e7e0;font-family:${mono};position:relative;overflow:hidden">
    <div style="position:absolute;left:84px;top:0;bottom:0;width:3px;background:#ff7a4d"></div>
    <div style="position:absolute;left:73px;top:92px;width:25px;height:25px;border-radius:50%;background:#ff7a4d"></div>
    <div style="position:absolute;left:136px;top:84px;right:72px">
      <p style="font-size:24px;line-height:1.6"><span style="color:#68665f">commit </span><b style="color:#ff7a4d">cb1551d</b> <span style="color:#ff7a4d">(<b style="color:#7fc98a">HEAD</b> -&gt; main)</span></p>
      <p style="font-size:24px;line-height:1.6;color:#a3a199">Author: Axolotl</p>
      <p style="margin-top:48px;font-size:76px;font-weight:700;line-height:1.18;letter-spacing:-0.06em;word-spacing:-0.22em">DB 서버,<br>이제 안 띄워도 돼요.</p>
      <p style="margin-top:44px;font-size:28px;color:#a3a199"><span style="color:#68665f">$</span> npm install @3xhaust/gitdb</p>
    </div>
    <img src="${darkIcon}" style="position:absolute;right:72px;top:84px;width:56px">
  </body>`,
  "public/og/home.png",
);
await browser.close();
console.log("wrote icons, card shots and og/home.png");

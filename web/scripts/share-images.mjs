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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  await ctx.addInitScript(([mode, lang]) => {
    localStorage.setItem("axolotl-prefs", JSON.stringify({ state: { mode, lang }, version: 0 }));
    localStorage.setItem("axolotl-consent", JSON.stringify({ state: { choice: "reject" }, version: 0 }));
  }, [scheme, lang]);
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  await page.addStyleTag({ content: ".hero { grid-template-columns: minmax(0, 1fr) !important; } .hero-copy { display: none; } .repo { width: 860px; }" });
  await page.waitForTimeout(200);
  const box = await page.locator(".repo").boundingBox();
  const path = join(web, `.shot-${scheme}-${lang}.png`);
  await page.screenshot({ path, clip: { x: box.x, y: box.y, width: box.width, height: Math.round((box.width * 700) / 1080) } });
  await ctx.close();
  return path;
}

for (const scheme of ["light", "dark"]) {
  const shot = await shoot(scheme, "en");
  execFileSync("cwebp", ["-quiet", "-q", "86", "-resize", "2160", "1400", shot, "-o", join(web, `public/card-${scheme}.webp`)]);
  if (scheme === "light") {
    const img = `data:image/png;base64,${readFileSync(shot).toString("base64")}`;
    await still(
      1200,
      630,
      `<body style="background:radial-gradient(80% 110% at 100% 0%, #f9d6c6 0%, transparent 58%),linear-gradient(150deg,#f7f4ee,#f1ebe2);position:relative;overflow:hidden">
        <img src="${img}" style="position:absolute;left:620px;top:96px;width:900px;border-radius:18px;box-shadow:0 30px 80px rgb(40 20 10 / .2)">
        <div style="position:absolute;left:72px;top:72px;bottom:72px;width:520px;display:flex;flex-direction:column;justify-content:space-between">
          <div style="display:flex;align-items:center;gap:16px">
            <span style="width:68px;height:68px;border-radius:17px;background:#151514;display:grid;place-items:center"><img src="${darkIcon}" style="width:44px"></span>
            <b style="font-size:40px;letter-spacing:-0.02em;color:#131312">GitDB</b>
          </div>
          <div>
            <p style="font-size:60px;font-weight:700;letter-spacing:-0.04em;line-height:1.14;color:#131312">GitHub 저장소가<br>곧 데이터베이스예요.</p>
            <p style="margin-top:24px;font:500 24px ${mono};color:#5f5e58">npm install @3xhaust/gitdb</p>
          </div>
        </div>
      </body>`,
      "public/og/home.png",
    );
  }
  rmSync(shot);
}
await browser.close();
console.log("wrote icons, card shots and og/home.png");

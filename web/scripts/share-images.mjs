import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const web = resolve(import.meta.dirname, "..");
const { chromium } = createRequire(resolve(web, "../../axolotl/package.json"))("playwright-core");
const url = process.env.GITDB_WEB_URL || "http://localhost:4190/gitdb";

const iconSvg = readFileSync(join(web, "public/icon.svg"), "utf8");
const icon = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString("base64")}`;
const darkIcon = `data:image/svg+xml;base64,${Buffer.from(iconSvg.replace(".r{fill:#151514}", ".r{fill:#efede6}").replaceAll('fill="#fff"', 'fill="#151514"')).toString("base64")}`;
const base = "*{margin:0;box-sizing:border-box}html,body{width:100%;height:100%}";

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

async function still(width, height, body, out, transparent = false) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head>${body}</html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(web, out), omitBackground: transparent });
  await page.close();
}

await still(32, 32, `<body style="display:grid;place-items:center"><img src="${icon}" style="width:28px"></body>`, "public/icon-32.png", true);
await still(180, 180, `<body style="display:grid;place-items:center;background:#151514"><img src="${darkIcon}" style="width:112px"></body>`, "public/icon-180.png");

async function open(scheme, lang, viewport, scale) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: "reduce" });
  await ctx.addInitScript(
    ([mode, lang]) => {
      localStorage.setItem("axolotl-prefs", JSON.stringify({ state: { mode, lang }, version: 0 }));
      localStorage.setItem("axolotl-consent", JSON.stringify({ state: { choice: "denied" }, version: 0 }));
    },
    [scheme, lang],
  );
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelector("vite-error-overlay")?.remove());
  return { ctx, page };
}

const W = 640;
const H = Math.round((W * 700) / 1080);
for (const scheme of ["light", "dark"]) {
  const { ctx, page } = await open(scheme, "en", { width: 900, height: 900 }, 2160 / W);
  await page.addStyleTag({
    content: `.top, .hero-text, footer, #start, #fit, .p-head .seg, .c.next { display: none !important }
      html body { background: transparent !important }
      .hero { display: block !important; min-height: 0 !important; padding: 0 !important }
      .proof { position: fixed !important; left: 40px; top: 40px; width: ${W - 40}px; box-shadow: 0 24px 60px rgb(0 0 0 / 0.12) }`,
  });
  await page.waitForTimeout(300);
  const shot = join(web, `.shot-${scheme}.png`);
  await page.screenshot({ path: shot, clip: { x: 0, y: 0, width: W, height: H }, omitBackground: true });
  execFileSync("cwebp", ["-quiet", "-q", "88", "-alpha_q", "100", "-resize", "2160", "1400", shot, "-o", join(web, `public/card-${scheme}.webp`)]);
  rmSync(shot);
  await ctx.close();
}

{
  const { ctx, page } = await open("light", "ko", { width: 1200, height: 630 }, 1);
  await page.addStyleTag({
    content: `.top, .lede, .actions, .p-foot { display: none !important }
      main { padding: 0 56px !important; max-width: none !important }
      .hero { min-height: 630px !important; padding: 0 !important; gap: 48px !important; align-items: center !important; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr) !important }
      .hero-text { padding-top: 0 !important }
      .h1 { font-size: 64px !important }
      .install { margin-top: 40px !important }
      .install .copy { display: none !important }`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(web, "public/og/home.png") });
  await ctx.close();
}

await browser.close();
console.log("wrote icons, card shots and og/home.png");

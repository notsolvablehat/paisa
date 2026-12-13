/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
const { chromium } = require(process.env.PW);
const fs = require("fs");
const OUT = process.argv[2];
const img = (n) => "data:image/png;base64," + fs.readFileSync(`raw/${n}.png`).toString("base64");
const FONTS = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500&family=Inter:wght@400;500&display=swap">`;
const RING = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 256 256"><circle cx="128" cy="128" r="70" fill="none" stroke="#F4F2EC" stroke-opacity="0.14" stroke-width="22"/><circle cx="128" cy="128" r="70" fill="none" stroke="#E8532F" stroke-width="22" stroke-linecap="round" stroke-dasharray="330 110"/><circle cx="177.5" cy="78.5" r="11" fill="#F4F2EC"/></svg>`;
const BASE = `*{margin:0;box-sizing:border-box} body{background:#111210;color:#F4F2EC;font-family:Inter,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased}`;

const posters = [
  ["1-overview", "One number", "Know what's safe<br>to spend today"],
  ["2-storage", "No SMS reading. No bank linking.", "Your data stays<br>on your phone"],
  ["3-transactions", "Swipe to edit or delete", "Every spend<br>in one place"],
  ["4-reminders", "The day before and on the day", "Bills that<br>remind you"],
  ["5-settings", "Plus an app lock", "Reminders<br>you control"],
];
const poster = (shot, kicker, title) => `<!doctype html><html><head>${FONTS}<style>${BASE}
.wrap{width:1080px;height:1920px;position:relative;background:radial-gradient(900px 700px at 80% 0%,rgba(232,83,47,.22),transparent 70%),#111210}
.k{position:absolute;left:96px;top:120px;font-size:34px;font-weight:500;color:#FF8A70;letter-spacing:-.01em}
.t{position:absolute;left:92px;top:178px;font-family:Geist,Inter,sans-serif;font-size:96px;line-height:1.02;font-weight:500;letter-spacing:-.045em}
.phone{position:absolute;left:150px;top:500px;width:780px;border-radius:64px;border:8px solid #2E2E33;overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,.6)}
.phone img{display:block;width:100%}
</style></head><body><div class="wrap"><div class="k">${kicker}</div><div class="t">${title}</div><div class="phone"><img src="${img(shot)}"></div></div></body></html>`;

const feature = `<!doctype html><html><head>${FONTS}<style>${BASE}
.wrap{width:1024px;height:500px;position:relative;background:radial-gradient(600px 500px at 85% 20%,rgba(232,83,47,.25),transparent 70%),#111210}
.brand{position:absolute;left:72px;top:92px;display:flex;align-items:center;gap:18px;font-family:Geist,Inter,sans-serif;font-size:64px;font-weight:600;letter-spacing:-.04em}
.brand b{color:#E8532F}
.t{position:absolute;left:76px;top:212px;font-family:Geist,Inter,sans-serif;font-size:46px;line-height:1.08;font-weight:500;letter-spacing:-.035em;width:520px}
.s{position:absolute;left:78px;top:350px;font-size:24px;color:#BDBDC4}
.phone{position:absolute;left:640px;top:56px;width:300px;border-radius:30px;border:5px solid #2E2E33;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.phone img{display:block;width:100%}
</style></head><body><div class="wrap"><div class="brand">${RING(76)}<span>paisa<b>.</b></span></div><div class="t">Know what's safe to spend today.</div><div class="s">An expense tracker that never reads your SMS.</div><div class="phone"><img src="${img("1-overview")}"></div></div></body></html>`;

const icon = `<!doctype html><html><head><style>${BASE}</style></head><body><svg width="512" height="512" viewBox="0 0 256 256"><rect width="256" height="256" fill="#111210"/><circle cx="128" cy="128" r="70" fill="none" stroke="#F4F2EC" stroke-opacity="0.14" stroke-width="22"/><circle cx="128" cy="128" r="70" fill="none" stroke="#E8532F" stroke-width="22" stroke-linecap="round" stroke-dasharray="330 110"/><circle cx="177.5" cy="78.5" r="11" fill="#F4F2EC"/></svg></body></html>`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const render = async (html, w, h, path) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path, clip: { x: 0, y: 0, width: w, height: h } });
    await page.close();
  };
  fs.mkdirSync(`${OUT}/screenshots`, { recursive: true });
  for (const [shot, k, t] of posters) await render(poster(shot, k, t), 1080, 1920, `${OUT}/screenshots/${shot}.png`);
  await render(feature, 1024, 500, `${OUT}/feature-graphic.png`);
  await render(icon, 512, 512, `${OUT}/icon-512.png`);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

// Renders the still pictures of the shop (public/walk/) from the 3D model, for
// phones, reduced motion and visitors without JavaScript. Run it after changing
// anything in components/walk/scene:
//
//   npx -y esbuild@0.25 components/walk/scene/index.ts --bundle --format=iife \
//     --global-name=SHOP --outfile=/tmp/shop.js
//   node scripts/render-walk.mjs /tmp/shop.js
//
// Needs Playwright with Chromium, and sharp (installed with Next.js).
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");

const bundle = process.argv[2];
const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
await page.setContent('<body style="margin:0"><canvas id="c" style="width:1600px;height:1200px;display:block"></canvas>');
await page.addScriptTag({ path: bundle });
await page.evaluate(() => {
  window.shop = SHOP.createShop(document.getElementById("c"));
  window.shop.resize(1600, 1200, 1);
});

const views = {
  door: "SHOP.VIEWS.door",
  val: "SHOP.VIEWS.chair(1)",
  vlad: "SHOP.VIEWS.chair(3)",
  rafael: "SHOP.VIEWS.chair(4)",
  shop: "SHOP.VIEWS.shop",
};
for (const [name, view] of Object.entries(views)) {
  await page.evaluate(`shop.render(${view})`);
  const png = await page.screenshot({ timeout: 120000 });
  await sharp(png).webp({ quality: 86 }).toFile(`public/walk/${name}.webp`);
}

// Where the labels sit on the overhead picture, as percentages.
const spots = await page.evaluate(() => {
  const s = SHOP.SPOTS;
  const all = { door: s.door, register: s.register, waiting: s.waiting, Val: s.chair(1), Vlad: s.chair(3), Rafael: s.chair(4) };
  window.shop.render(SHOP.VIEWS.shop);
  return Object.fromEntries(
    Object.entries(all).map(([key, p]) => {
      const at = window.shop.project(p);
      return [key, { x: +(at.x / 16).toFixed(2), y: +(at.y / 12).toFixed(2) }];
    }),
  );
});
writeFileSync("components/walk/stills.json", JSON.stringify(spots, null, 2) + "\n");
await browser.close();

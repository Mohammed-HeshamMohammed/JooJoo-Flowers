// Takes the pictures the site shows: one of every scene for the album (../src/album/<id>.webp) and the one that appears when
// someone shares the link (../public/lake.jpg).
//
//   npm run pictures      (needs Playwright with Chromium; run `npm install` in the folder above first)
//
// Name scenes to redo only those:  npm run pictures -- rose galaxy
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));

// The moment of each scene that is shown. All others: their last one.
const MOMENTS = { lanterns: 17, jellyfish: 14, bear: 17 };

const server = await createServer({ root, server: { port: 5399, watch: null }, logLevel: "warn" });
await server.listen();
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const site = server.resolvedUrls.local[0], open = async (width, height, deviceScaleFactor) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.goto(`${site}#teddy`);
    await page.waitForFunction(() => window.stage);
    await page.addStyleTag({ content: "body > :not(#scene) { display: none !important }" });
    return page;
  };
  const wanted = process.argv.slice(2), page = await open(400, 300, 2);
  const ids = await page.evaluate(async () => (await import("/src/prizes.js")).PRIZES.map(p => p.id));
  const files = []; // written at the end: a new file would make the page load again
  for (const id of ids.filter(id => !wanted.length || wanted.includes(id))) {
    await page.evaluate(([id, t]) => window.stage.at(id, t), [id, MOMENTS[id] ?? 18]);
    const shot = (await page.screenshot()).toString("base64");
    const webp = await page.evaluate(async shot => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), canvas = new OffscreenCanvas(480, 360), pen = canvas.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(picture, 0, 0, 480, 360);
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/webp", quality: 0.8 })).arrayBuffer());
      return btoa(bytes.reduce((s, b) => s + String.fromCharCode(b), ""));
    }, shot);
    files.push([`src/album/${id}.webp`, Buffer.from(webp, "base64")]);
  }
  await page.close(); // two pages drawing at once would slow each other to a crawl
  if (!wanted.length || wanted.includes("lake")) {
    // From the story: the light over the water, before anything else has appeared.
    const wide = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await wide.goto(site);
    await wide.click("#first");
    await wide.waitForFunction(() => window.film, null, { timeout: 60000 });
    await wide.addStyleTag({ content: "#welcome, #film { display: none !important }" });
    await wide.evaluate(() => window.film.at(window.film.when("light", "end", -4)));
    files.push(["public/lake.jpg", await wide.screenshot({ type: "jpeg", quality: 86 })]);
  }
  for (const folder of ["src/album", "public"]) await mkdir(`${root}/${folder}`, { recursive: true });
  for (const [name, data] of files) await writeFile(`${root}/${name}`, data);
  console.log(files.map(([name, data]) => `${name}  ${Math.round(data.length / 1024)} KB`).join("\n"));
} finally {
  await browser.close();
  await server.close();
}

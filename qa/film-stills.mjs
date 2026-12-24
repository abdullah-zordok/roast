// Renders the pictures the front page needs from its own 3D scene: the first frame,
// the stills for people who prefer less motion, and a bag for every coffee.
// Usage: node qa/film-stills.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
import { beans } from "../domain.ts";

const server = await createServer({ configFile: false, logLevel: "error", server: { port: 4733, strictPort: true, host: "127.0.0.1", hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
const out = new URL("../public/film/", import.meta.url);
mkdirSync(out, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  await page.route("**/blank", (r) => r.fulfill({ contentType: "text/html", body: "<canvas></canvas>" }));
  await page.goto("http://127.0.0.1:4733/blank");
  const labels = beans.map((b, id) => ({ id, country: b.country.split("|")[1].toUpperCase(), name: b.name.split("|")[1].toUpperCase(), weight: "250 G" }));
  await page.evaluate(async () => {
    const font = new FontFace("Barlow Condensed", "url(/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2)", { weight: "800" });
    document.fonts.add(await font.load());
    const mark = new Image();
    mark.src = "/brand/inverse.svg";
    await mark.decode();
    const { createFilm } = await import("/film/scene.ts");
    const canvas = document.querySelector("canvas"),
      film = createFilm(canvas, false);
    film.sharpness(1);
    await new Promise((r) => setTimeout(r, 500));
    const grab = async (w, h) => {
      // Draw twice the size, then shrink for clean edges.
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      x.imageSmoothingQuality = "high";
      x.drawImage(canvas, 0, 0, w, h);
      const blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.84));
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let s = "";
      for (const b of bytes) s += String.fromCharCode(b);
      return btoa(s);
    };
    window.frame = (w, h, f, label) => {
      if (label) film.label(label);
      film.resize(w * 2, h * 2);
      film.render({ time: 0, px: 0, py: 0, side: -1, centred: true, ...f });
      return grab(w, h);
    };
    // The dripper over its cup, without the kettle.
    window.corner = () => {
      const { scene, camera, renderer, kettle } = film.parts;
      film.resize(2000, 1500);
      film.render({ p: 0.742, heat: 0.77, time: 3, px: 0, py: 0, side: -1, centred: true });
      kettle.visible = false;
      renderer.render(scene, camera);
      return grab(1000, 750);
    };
    // Three bags side by side for the tasting box.
    window.trio = async (labels) => {
      const c = document.createElement("canvas"),
        x = c.getContext("2d"),
        spots = [
          [-10, 70, 560],
          [450, 70, 560],
          [180, 30, 660],
        ];
      c.width = 1000;
      c.height = 750;
      x.imageSmoothingQuality = "high";
      for (const [i, l] of labels.entries()) {
        const img = new Image();
        img.src = "data:image/webp;base64," + (await window.bag(l, 2));
        await img.decode();
        const [left, top, w] = spots[i];
        x.drawImage(img, left, top, w, (w * 520) / 480);
      }
      return c.toDataURL("image/webp", 0.84).split(",")[1];
    };
    window.bag = (label, big = 1) => {
      const { scene, camera, renderer, bag, table, spilled, steam, sun } = film.parts;
      film.label(label);
      film.resize(960 * big, 1040 * big);
      film.render({ p: 1, heat: 0.77, time: 0, px: 0, py: 0, side: -1, centred: true });
      spilled.visible = false;
      for (const { s } of steam) s.visible = false;
      // Only the bag and the floor it stands on.
      const floor = table.position.y;
      for (const m of table.children) m.visible = m.material.type === "ShadowMaterial";
      bag.position.set(0, floor + 2.02, 0);
      bag.rotation.set(-0.05, 0.3, 0);
      camera.clearViewOffset();
      camera.aspect = 480 / 520;
      camera.position.set(0, floor + 3.1, 10.4);
      camera.lookAt(0, floor + 2, 0);
      camera.updateProjectionMatrix();
      sun.position.set(-4, floor + 9, 6);
      sun.target.position.set(0, floor + 1, 0);
      renderer.render(scene, camera);
      const done = grab(480 * big, 520 * big);
      for (const m of table.children) m.visible = true;
      return done;
    };
  });
  const save = (name, data) => {
    const bytes = Buffer.from(data, "base64");
    writeFileSync(new URL(name + ".webp", out), bytes);
    console.log(name, Math.round(bytes.length / 1024) + " KB");
  };
  const shoot = (name, w, h, frame, label) => page.evaluate((a) => window.frame(...a), [w, h, frame, label]).then((d) => save(name, d));
  await shoot("bean", 900, 900, { p: 0, heat: 0 });
  for (const [i, heat] of [0.6, 0.77, 0.95].entries()) await shoot("roast-" + i, 1000, 750, { p: 0.335, heat });
  await shoot("grind", 1000, 750, { p: 0.5, heat: 0.77, time: 3 });
  await shoot("pour", 1000, 750, { p: 0.69, heat: 0.77, time: 3 });
  save("corner", await page.evaluate(() => window.corner()));
  save("trio", await page.evaluate((l) => window.trio(l), [labels[0], labels[3], labels[7]]));
  for (const l of labels) {
    if (l.id !== 5) await shoot("serve-" + l.id, 1000, 750, { p: 1, heat: [0.6, 0.77, 0.95][beans[l.id].roast], time: 3 }, l);
    save("bag-" + l.id, await page.evaluate((l) => window.bag(l), l));
  }
} finally {
  await browser.close();
  await server.close();
}

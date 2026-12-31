// Checks the app without a connection and on a device without WebGL. Same setup as planner.cjs.
const { chromium } = require("playwright"), URL_ = process.env.URL ?? "http://localhost:5200/";
let bad = 0; const ok = (name, got, want = true) => { const pass = JSON.stringify(got) === JSON.stringify(want); if (!pass) bad++; console.log(pass ? "ok  " : "FAIL", name, pass ? "" : JSON.stringify(got)); };
const seed = (mode) => (m) => { if (!localStorage.getItem("city-planner/prefs")) localStorage.setItem("city-planner/prefs", JSON.stringify({ mode: m, motion: "less" })); };
const offline = async () => {
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), c = await b.newContext({ viewport: { width: 393, height: 600 } }); await c.addInitScript(seed(), "own"); const p = await c.newPage(), errors = []; p.setDefaultTimeout(5000); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(URL_); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500); ok("the app itself is cached at once", await p.evaluate(async () => (await caches.keys()).length), 1);
  await p.evaluate(async () => (await navigator.serviceWorker.ready).active.postMessage("rest"));
  const count = () => p.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).filter((r) => r.url.endsWith(".bin")).length); for (let i = 0; i < 40 && (await count()) < 12; i++) await p.waitForTimeout(250); ok("all buildings are cached", await count(), 12);
  await c.setOffline(true); await p.reload(); ok("opens offline", await p.locator("h1").count(), 1); await p.getByLabel("New task").fill("Written offline"); await p.keyboard.press("Enter"); await p.waitForTimeout(300); await p.reload(); ok("keeps what was written offline", await p.getByText("Written offline").count(), 1);
  await p.waitForSelector(".stage canvas, canvas", { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(3000); ok("3D works offline", await p.evaluate(() => !!document.querySelector("canvas") && !document.querySelector(".flat"))); await p.evaluate(() => (location.hash = "year")); await p.waitForTimeout(1500); ok("other sections open offline", await p.locator("h1").innerText(), String(new Date().getFullYear())); ok("no errors", errors, []); await b.close();
};
const plain = async () => {
  const b = await chromium.launch({ args: ["--disable-3d-apis"] }), c = await b.newContext({ viewport: { width: 393, height: 852 }, serviceWorkers: "block" }); await c.addInitScript(seed(), "example"); const p = await c.newPage(), errors = []; p.setDefaultTimeout(5000); p.on("pageerror", (e) => errors.push(e.message));
  for (const s of ["today", "calendar", "goals", "money", "year"]) { await p.goto(URL_ + "#" + s); await p.reload(); await p.waitForTimeout(700); if (s !== "calendar") ok("drawing instead of 3D: " + s, await p.locator(".flat").count(), 1); if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/flat-${s}.png` }); } ok("no errors without 3D", errors, []); await b.close();
};
Promise.all([offline(), plain()]).then(() => { console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0); }, (e) => { console.log("FAIL", e.message.slice(0, 400)); process.exit(1); });

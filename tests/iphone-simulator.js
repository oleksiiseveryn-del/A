// Drives real Safari in the iPhone simulator (macOS only) through safaridriver and takes screenshots.
//   node tests/iphone-simulator.js <address of the app> <simulator id> <folder>
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const [, , app, udid, out] = process.argv;
const DRIVER = "http://localhost:4444";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let session;

async function wd(method, route, body) {
  const res = await fetch(DRIVER + (session ? `/session/${session}` : "") + route, { method, body: body && JSON.stringify(body), headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(session ? 20000 : 90000) });
  const { value } = await res.json();
  if (value?.error) throw new Error(`${route}: ${value.error} ${value.message}`);
  return value;
}
const js = (script, ...args) => wd("POST", "/execute/sync", { script, args });
const find = async (css) => {
  for (let i = 0; ; i++) {
    try { return Object.values(await wd("POST", "/element", { using: "css selector", value: css }))[0]; }
    catch (error) { if (i === 8) throw new Error(`${css} fehlt. ${await js("return JSON.stringify(window.trace)")}`); await wait(400); }
  }
};
// Touches sent by safaridriver sometimes hang or overlap, so the way through the app uses clicks from the page.
const tap = async (css) => { const el = await find(css); await js("arguments[0].click()", { "element-6066-11e4-a52e-4f735466cecf": el }); await wait(500); };
const touch = async (css) => { await wd("POST", `/element/${await find(css)}/click`, {}); await wait(500); };
const type = async (css, text) => { await wd("POST", `/element/${await find(css)}/value`, { text }); await wait(300); };
const shot = (name) => { execFileSync("xcrun", ["simctl", "io", udid, "screenshot", path.join(out, name + ".png")], { stdio: "ignore" }); };
const failures = [];
const check = (name, ok, detail = "") => { console.log((ok ? "ok      " : "FEHLER  ") + name + (detail ? "  " + detail : "")); if (!ok) failures.push(name); };

setTimeout(() => { console.log("Zeitgrenze erreicht"); try { shot("zeitgrenze"); } catch { /* no simulator */ } process.exit(1); }, 5 * 60000).unref();

(async () => {
  fs.mkdirSync(out, { recursive: true });
  shot("0-safari");
  for (let attempt = 1; !session; attempt++) {
    try {
      session = (await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari", platformName: "iOS", "safari:useSimulator": true, "safari:deviceUDID": udid } } })).sessionId;
    } catch (error) {
      if (attempt === 5) throw error;
      console.log(`Versuch ${attempt}: ${error.message.slice(0, 160)}`);
      await wait(10000);
    }
  }
  await wd("POST", "/url", { url: app });
  await wait(2500);
  await js(`window.errors = []; window.trace = [];
    window.addEventListener('error', (e) => { errors.push(e.message); trace.push('Fehler ' + e.message); });
    for (const type of ['touchstart', 'touchend', 'pointerup', 'click']) window.addEventListener(type, (e) => {
      const p = e.changedTouches ? e.changedTouches[0] : e;
      trace.push(type + ' ' + (e.target.id || e.target.className?.baseVal || e.target.className || e.target.tagName) + ' ' + Math.round(p.clientX) + ',' + Math.round(p.clientY));
      if (trace.length > 40) trace.shift();
    }, true);
    new MutationObserver((list) => list.forEach((m) => { m.addedNodes.forEach((n) => n.id && trace.push('+' + n.id)); m.removedNodes.forEach((n) => n.id && trace.push('-' + n.id)); })).observe(document.body, { childList: true });`);
  shot("1-start");
  while (await js("return !!document.querySelector('#ob-next')")) await tap("#ob-next");
  shot("2-chats");

  await tap("#btn-new");
  await type("#ce-name", "Peter Muster");
  await type("#ce-phone", "01711234567");
  shot("3-kontakt");
  await tap("#ce-save");
  await type("#draft", "Guten Tag, der Estrich kommt am Dienstag um 7 Uhr.");
  await wait(800);
  shot("4-tastatur");
  const box = await js("const r = document.querySelector('.composer').getBoundingClientRect(), v = visualViewport; return { bottom: r.bottom, end: v.offsetTop + v.height, view: v.height, page: document.documentElement.clientHeight, zoom: v.scale }");
  check("Eingabefeld bleibt über der Tastatur sichtbar", box.bottom <= box.end + 1, JSON.stringify(box));
  check("Kein Zoom beim Tippen", box.zoom < 1.05);
  check("Nichts ragt über den Rand", await js("return document.documentElement.scrollWidth <= innerWidth"));

  await tap("#btn-back"); await wait(700);
  for (const name of ["contacts", "calls", "tasks", "settings"]) { await tap(`[data-tab=${name}]`); shot("5-" + name); }
  await tap("[data-tab=contacts]");
  await tap("[data-do=chat]");
  await tap("[data-via=sms]");
  await type("#draft", "Hallo aus OS");
  check("Keine Skriptfehler", !(await js("return errors.length")), await js("return errors.join('; ')"));

  // The real hand-over: Nachrichten must come up with number and text.
  await touch("#btn-send").catch((e) => console.log("Hinweis:", e.message));
  await wait(2500);
  shot("6-sms-frage");
  await wd("POST", "/alert/accept", {}).catch(() => {});
  await wait(4000);
  shot("7-sms");
  await wd("DELETE", "").catch(() => {});
  console.log(failures.length ? `\n${failures.length} fehlgeschlagen` : "\niPhone-Simulator: alles bestanden");
  process.exit(failures.length ? 1 : 0);
})().catch((error) => { console.error(error); try { shot("fehler"); } catch { /* no simulator */ } process.exit(1); });

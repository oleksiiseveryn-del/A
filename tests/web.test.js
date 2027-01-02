// Runs the web app like a user on an iPhone. Outside services are answered locally.
//   node tests/web.test.js [chromium|webkit] [folder for screenshots]
const { chromium, webkit, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");

const { AsyncLocalStorage } = require("async_hooks");
const running = new AsyncLocalStorage();
const engine = process.argv[2] || "chromium";
const shots = process.argv[3] === "live" ? null : process.argv[3];
const root = path.join(__dirname, "..", "web");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".wasm": "application/wasm" };
const TOKEN = "123456789:" + "A".repeat(35);

const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

// "live" asks the real Telegram servers, with made-up keys that they must refuse.
const live = process.argv.includes("live");
const tests = [];
const test = (name, fn, real = false) => { if (real === live) tests.push([name, fn]); };
let browser, base;

// Opens the app with stored data; links to other apps are recorded instead of followed.
async function open(stored = {}, { standalone = false, ...options } = {}) {
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "de-DE", timezoneId: "Europe/Berlin", serviceWorkers: "block", ...options });
  if (engine === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  await context.route(/^https:\/\/(claude\.ai|meet\.|calendar\.google|t\.me|ig\.me|m\.me)/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.problems = [];
  running.getStore().page = page;
  page.on("pageerror", (e) => page.problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) page.problems.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  await page.addInitScript((data) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const [k, v] of Object.entries(data)) localStorage.setItem("um." + k, JSON.stringify(v));
  }, stored);
  if (standalone) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "standalone", { get: () => true, configurable: true }));
  await page.goto(base);
  await page.evaluate(() => { window.opened = []; window.launch = (href) => window.opened.push(href); });
  return page;
}
const ready = { onboarded: 3 };
const PETER = { id: "k1", name: "Peter Muster", company: "Muster Bau", phone: "+491711234567", email: "peter@example.com" };
const opened = (page) => page.evaluate(() => window.opened.at(-1));
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem("um." + k)), key);
const snap = async (page, name) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(shots, `${engine}-${name}.png`) }); } };
const tab = (page, name) => page.click(`#tabbar [data-tab=${name}]`);
const toastText = (page) => page.textContent("#toast");

test("Beispiel-Chats verschwinden, eigene Daten bleiben", async () => {
  const page = await open({
    onboarded: true,
    accounts: [{ id: "d1", kind: "demo", name: "Demo", enabled: true }],
    conversations: [{ accountID: "d1", remoteID: "wa-bauherr", platform: "whatsapp", title: "Hr. Petersen", unreadCount: 2, messages: [{ id: "1", senderName: "x", text: "hallo", date: 1, isOutgoing: false }] }],
    contacts: [{ name: "Alt Kontakt", phone: "+4940123456" }],
    tasks: [{ id: "t", text: "Estrich bestellen", due: "", done: false, created: 1 }],
  });
  await page.waitForSelector("#onboarding");
  await snap(page, "01-start");
  while (await page.$("#ob-next")) await page.click("#ob-next");
  assert.deepEqual(await stored(page, "conversations"), []);
  assert.equal((await stored(page, "contacts"))[0].name, "Alt Kontakt");
  assert.equal((await stored(page, "tasks")).length, 1);
  assert.equal(await page.locator(".row").count(), 0);
  await snap(page, "02-leer");
  return page;
});

test("Kontakt anlegen und über WhatsApp schreiben", async () => {
  const page = await open(ready);
  await page.click("#btn-new");
  await page.fill("#ce-name", "Peter Muster");
  await page.fill("#ce-phone", "0171 / 123 45 67");
  await page.click("#ce-save");
  await page.fill("#draft", "Guten Tag & bis Freitag, 7:00 Uhr?\nGruß");
  await snap(page, "03-chat-neu");
  await page.click("#btn-send");
  assert.equal(await opened(page), "whatsapp://send?phone=491711234567&text=" + encodeURIComponent("Guten Tag & bis Freitag, 7:00 Uhr?\nGruß"));
  assert.match(await page.textContent(".bubble.out .when"), /an WhatsApp/);
  assert.equal(await page.inputValue("#draft"), "");
  return page;
});

test("SMS, Telegram, E-Mail, Signal und Instagram öffnen mit den richtigen Daten", async () => {
  const page = await open({ ...ready, contacts: [{ ...PETER, instagram: "peter.muster" }] });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  const send = async (via) => { await page.click(`[data-via=${via}]`); await page.fill("#draft", "Hallo ä"); await page.click("#btn-send"); return opened(page); };
  assert.equal(await send("sms"), "sms:+491711234567&body=Hallo%20%C3%A4");
  assert.equal(await send("telegram"), "tg://resolve?phone=491711234567&text=Hallo%20%C3%A4");
  assert.match(await send("email"), /^mailto:peter%40example\.com\?subject=[^&]+&body=Hallo%20%C3%A4%0A%0AMit%20freundlichen/);
  assert.equal(await send("signal"), "sgnl://signal.me/#p/+491711234567");
  assert.match(await toastText(page), /Text kopiert/);
  assert.equal(await send("instagram"), "https://ig.me/m/peter.muster");
  await snap(page, "04-kanaele");
  return page;
});

test("Nachricht einsetzen, KI öffnen, Antwort übernehmen", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.evaluate(() => { navigator.clipboard.readText = async () => window.clip; navigator.clipboard.writeText = async (t) => { window.clip = t; }; window.clip = "Wann kommt der Estrich?"; });
  await page.click("#btn-paste");
  assert.equal(await page.textContent(".bubble:not(.out) .txt"), "Wann kommt der Estrich?");
  await page.click("#btn-ki");
  await page.fill("#ki-ask", "Dienstag 7 Uhr zusagen");
  await snap(page, "05-ki");
  const [popup] = await Promise.all([page.context().waitForEvent("page"), page.click("[data-ki-go]")]);
  assert.match(popup.url(), /^https:\/\/claude\.ai\/artifact\/\w+#reply$/);
  await popup.close();
  const copied = await page.evaluate(() => window.clip);
  assert.match(copied, /Peter Muster: Wann kommt der Estrich\?/);
  assert.match(copied, /Dienstag 7 Uhr zusagen/);
  await page.evaluate(() => { window.clip = "Der Estrich kommt am Dienstag um 7 Uhr."; });
  await page.click("[data-ki-back]");
  assert.equal(await page.inputValue("#draft"), "Der Estrich kommt am Dienstag um 7 Uhr.");
  await snap(page, "06-chat");
  return page;
});

test("Ohne Zugriff auf die Zwischenablage erscheint ein Feld zum Einsetzen", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.evaluate(() => { navigator.clipboard.readText = async () => { throw new DOMException("x", "NotAllowedError"); }; });
  await page.click("#btn-paste");
  await page.fill("#paste-box", "Text vom Kunden");
  await page.click("#paste-ok");
  assert.equal(await page.textContent(".bubble .txt"), "Text vom Kunden");
  return page;
});

test("Videoanruf: gleicher Raum für beide, Notiz und Anrufliste", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "contacts");
  await page.click("[data-contact]");
  await snap(page, "07-kontakt");
  await page.click("[data-ka=video]");
  await page.click("[data-send=whatsapp]");
  const room = decodeURIComponent(await opened(page)).match(/https:\/\/meet\.ffmuc\.net\/OS-HSD-\w{12}\?lang=de/)[0];
  const href = await page.getAttribute("#call-go", "href");
  assert.ok(href.startsWith(room + "#"), href);
  assert.match(href, /startWithVideoMuted=false&userInfo\.displayName=%22Oleksii%20Severyn/);
  await snap(page, "08-videoanruf");
  await page.click("#plan summary");
  await page.waitForFunction(() => document.querySelector("#plan-when").value.endsWith("T09:00"));
  await page.click("[data-send=sms]");
  assert.match(decodeURIComponent(await opened(page)), /Einladung zum Videogespräch .* 09:00 Uhr/);
  const [popup] = await Promise.all([page.context().waitForEvent("page"), page.click("#call-go")]);
  await popup.close();
  assert.equal((await stored(page, "calls"))[0].kind, "video");
  await page.click("#call-note");
  await page.fill("#call-notes", "Pumpe bestellt");
  await snap(page, "09-notiz");
  await page.click("#call-send");
  assert.match(await opened(page), /Pumpe%20bestellt/);
  await tab(page, "calls");
  await page.click("[data-call-id]");
  assert.match(await page.textContent(".sheet"), /Erneut anrufen/);
  return page;
});

test("Telefonieren, Liste löschen, Kontakt löschen", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "contacts");
  await page.click("[data-do=call]");
  assert.equal(await opened(page), "tel:+491711234567");
  await tab(page, "calls");
  await snap(page, "10-anrufe");
  await page.click("#btn-dial");
  await page.fill("#dial-num", "040 18124794");
  await page.click("#dial-call");
  assert.equal(await opened(page), "tel:+494018124794");
  await page.click("[data-close]");
  await page.click("#btn-clear-calls");
  assert.equal((await stored(page, "calls")).length, 0);
  await tab(page, "contacts");
  await page.click("[data-contact]");
  await page.click("[data-ka=delete]");
  assert.equal((await stored(page, "contacts")).length, 0);
  return page;
});

test("Telegram-Bot: verbinden, empfangen, antworten, Foto senden, Chat löschen", async () => {
  const page = await open(ready);
  let updates = [{ update_id: 5, message: { message_id: 1, date: 1767000000, chat: { id: 77, first_name: "Anna" }, from: { first_name: "Anna", last_name: "Kunde" }, text: "Guten Tag, ich brauche ein Angebot." } }];
  const calls = [];
  await page.context().route(/^https:\/\/api\.telegram\.org\//, async (route) => {
    const req = route.request(), method = req.url().split("/").pop(), type = req.headers()["content-type"] || "";
    assert.notEqual(req.method(), "OPTIONS");
    if (method !== "deleteWebhook") assert.match(type, /form/, `${method}: ${type}`);
    calls.push([method, req.postData() || ""]);
    const wrong = !req.url().includes(TOKEN);
    const result = { getMe: { username: "hsd_bot" }, getUpdates: updates, sendMessage: { message_id: 2 }, sendPhoto: { message_id: 3 } }[method] ?? true;
    if (method === "getUpdates") updates = [];
    route.fulfill({ status: wrong ? 401 : 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/json",
      body: JSON.stringify(wrong ? { ok: false, description: "Unauthorized" } : { ok: true, result }) });
  });
  await tab(page, "settings");
  await page.click("#go-accounts");
  await page.click("[data-add=telegramBot]");
  await page.fill("#f-secret", "falsch");
  await page.click("#btn-save");
  assert.match(await toastText(page), /kein Bot-Token/);
  await snap(page, "11-bot");
  await page.fill("#f-secret", `Use this token to access the HTTP API:\n${TOKEN}\nKeep it secure`.replace(/\n/g, " "));
  await page.click("#btn-save");
  await page.waitForFunction(() => /@hsd_bot/.test(document.querySelector("#acc-list")?.textContent || ""));
  await tab(page, "inbox");
  await page.click("text=Anna Kunde");
  await page.fill("#draft", "Gerne, ich melde mich.");
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out");
  assert.match(calls.find(([m]) => m === "sendMessage")[1], /chat_id=77&text=Gerne/);
  assert.doesNotMatch(await page.textContent(".bubble.out"), /an Telegram/);
  await page.setInputFiles("#pick-photos", { name: "keller.png", mimeType: "image/png", buffer: fs.readFileSync(path.join(root, "icons/icon-192.png")) });
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out .att-img img");
  assert.ok(calls.some(([m]) => m === "sendPhoto"));
  await snap(page, "12-telegram");
  await page.click("#btn-more");
  await snap(page, "13-menue");
  await page.click("[data-act=delete]");
  await page.waitForSelector("#tabbar", { state: "visible" });
  assert.equal((await stored(page, "conversations")).length, 0);
  return page;
});

// Stands in for web/telegram.js, which telegram/telegram.test.js checks with Telegram's own formats.
const FAKE_TELEGRAM = `export async function createTelegram(o) {
  const log = (window.tg = { ...o, calls: [], logged: localStorage.tgLogged === "1" });
  const m = (id, n, text, out, extra) => ({ id: id + "-" + n, senderName: out ? "Ich" : "Peter Muster", text, attachment: null, date: Date.now() - 1e6 + n * 1000, isOutgoing: !!out, ...extra });
  const chat = (id, title, phone, messages, more) => ({ remoteID: id, platform: "telegram", title, phone, isGroup: id[0] === "-", messages, ...more });
  log.m = m; log.chat = chat;
  const call = (name, fn) => async (...a) => { log.calls.push([name, ...a.map((x) => x instanceof File ? x.name : x)]); return fn(...a); };
  const bad = (text, code) => { throw Object.assign(new Error(text), { code }); };
  return {
    me: call("me", () => log.logged ? { id: 1, name: "Oleksii Severyn", phone: "+49170" } : null),
    sendCode: call("sendCode", () => ({ hash: "h1", how: "app", length: 5 })),
    signIn: call("signIn", (p, h, c) => c === "12345" ? false : bad("Der Code stimmt nicht.", "PHONE_CODE_INVALID")),
    password: call("password", (p) => { if (p !== "geheim") bad("Das Passwort stimmt nicht."); log.logged = true; localStorage.tgLogged = "1"; }),
    listen: call("listen", () => {}),
    chats: call("chats", () => [chat("2", "Peter Muster", "+491711234567", [m("2", 5, "Wann kommt der Estrich?")], { unreadExact: 2, muted: false }), chat("-9", "Baustelle Harburg", "", [m("-9", 3, "Gerüst steht")], { unreadExact: 7, muted: true })]),
    history: call("history", (id) => id === "2" ? [m("2", 3, "Guten Tag"), m("2", 4, "", false, { attachment: { kind: "image", name: "Foto.jpg", mime: "image/png", size: 99, src: { type: "tg", key: "k", chat: "2", message: 4 } } }), m("2", 5, "Wann kommt der Estrich?")] : []),
    find: call("find", (phone) => phone === "+491721112223" ? chat("3", "Eva", "", []) : bad("Diese Person ist nicht bei Telegram oder hat ihre Nummer verborgen.")),
    send: call("send", (id, text) => m(id, 100 + log.calls.length, text, true, { date: Date.now() })),
    sendFile: call("sendFile", (id) => id + "-200"),
    download: call("download", async () => (await fetch("icons/icon-192.png")).blob()),
    read: call("read", () => {}), logout: call("logout", () => {}), close() {},
  };
}`;
const openTelegram = async (data, options) => {
  const page = await open(data, options);
  await page.context().route("**/telegram.js", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE_TELEGRAM }));
  return page;
};
const TG = { ...ready, accounts: [{ id: "tg", kind: "telegram", name: "Telegram", username: "Oleksii Severyn", enabled: true }], "secret.tg": { apiId: 1, apiHash: "a" } };
const calls = (page, name) => page.evaluate((n) => window.tg.calls.filter((c) => c[0] === n), name);

test("Telegram verbinden: Zugang, Nummer, Code, Passwort, auch nach dem Wechsel der App", async () => {
  const page = await openTelegram({ ...ready, contacts: [PETER] });
  await page.click("[data-go=telegram]");
  await snap(page, "20-tg-zugang");
  await page.fill("#tg-id", " 12345678 ");
  await page.fill("#tg-hash", "abc");
  await page.click("#tg-next");
  assert.match(await toastText(page), /32 Zeichen/);
  await page.fill("#tg-hash", "0123456789ABCDEF0123456789abcdef");
  await page.click("#tg-next");
  await page.fill("#tg-phone", "0170 7654321");
  await snap(page, "21-tg-nummer");
  await page.click("#tg-next");
  await page.waitForSelector("#tg-code");
  assert.deepEqual((await calls(page, "sendCode"))[0], ["sendCode", "+491707654321"]);
  await page.reload(); // iOS removed OS from memory while the code was read
  await page.waitForSelector("#tg-code");
  await snap(page, "22-tg-code");
  await page.fill("#tg-code", "99999");
  await page.click("#tg-next");
  await page.waitForFunction(() => /stimmt nicht/.test(document.querySelector("#toast").textContent));
  await page.fill("#tg-code", "12345");
  await page.click("#tg-next");
  await page.fill("#tg-pass", "geheim");
  await page.click("#tg-next");
  await page.waitForSelector("text=Wann kommt der Estrich?");
  assert.equal(await page.textContent("#unread-badge"), "2"); // the muted group does not count
  assert.equal(await page.evaluate(() => localStorage.getItem("um.telegramLogin")), null);
  await snap(page, "23-tg-chats");
  return page;
});

test("Telegram: sofort senden, live empfangen, Verlauf, Foto, gelesen", async () => {
  const page = await openTelegram({ ...TG, contacts: [PETER] });
  await page.evaluate(() => { localStorage.tgLogged = "1"; });
  await page.reload();
  await page.evaluate(() => { window.opened = []; window.launch = (href) => window.opened.push(href); });
  await page.click("text=Wann kommt der Estrich?");
  await page.waitForSelector(".att-img img");
  assert.deepEqual(await page.locator(".bubble .txt").allTextContents(), ["Guten Tag", "Wann kommt der Estrich?"]);
  assert.deepEqual((await calls(page, "read"))[0], ["read", "2"]);
  await page.fill("#draft", "Am Dienstag um 7 Uhr.");
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out");
  assert.deepEqual(await calls(page, "send"), [["send", "2", "Am Dienstag um 7 Uhr."]]);
  assert.equal(await page.evaluate(() => window.opened.length), 0);
  await page.evaluate(() => tg.onChat({ ...tg.chat("2", "Peter Muster", "+491711234567", [tg.m("2", 900, "Danke, passt!", false, { date: Date.now() })]), fresh: true }));
  await page.waitForSelector("text=Danke, passt!");
  assert.equal((await calls(page, "read")).length, 2);
  await page.evaluate(() => { tg.onEdit(tg.chat("2", "Peter Muster", "", [tg.m("2", 900, "Danke, passt sehr gut!")])); });
  await page.waitForSelector("text=Danke, passt sehr gut!");
  await snap(page, "24-tg-chat");
  await page.evaluate(() => tg.onDelete([900], null));
  await page.waitForFunction(() => !document.querySelector("#messages").textContent.includes("passt sehr gut"));
  await page.setInputFiles("#pick-files", { name: "Plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out .att-file");
  assert.deepEqual((await calls(page, "sendFile"))[0], ["sendFile", "2", "Plan.pdf"]);
  await page.click("#btn-back");
  await page.evaluate(() => tg.onChat({ ...tg.chat("2", "Peter Muster", "+491711234567", [tg.m("2", 901, "Noch eine Frage", false, { date: Date.now() })]), fresh: true }));
  await page.waitForFunction(() => document.querySelector("#unread-badge").textContent === "1");
  return page;
});

test("Ein Kontakt, mehrere Wege: Wechsel zwischen Telegram und WhatsApp nimmt den Text mit", async () => {
  const page = await openTelegram({ ...TG, contacts: [PETER, { id: "k2", name: "Eva", phone: "+491721112223" }, { id: "k3", name: "Ohne Telegram", phone: "+491739998887" }] });
  await page.evaluate(() => { localStorage.tgLogged = "1"; });
  await page.reload();
  await page.evaluate(() => { window.opened = []; window.launch = (href) => window.opened.push(href); });
  await page.waitForSelector("text=Wann kommt der Estrich?");
  await tab(page, "contacts");
  await page.click("[data-contact=k1] [data-do=chat]");
  await page.fill("#draft", "Hallo Peter");
  await page.click("[data-via=telegram]");
  await page.waitForFunction(() => document.querySelector("#chat-sub").textContent === "Telegram");
  assert.equal(await page.inputValue("#draft"), "Hallo Peter");
  await page.click("[data-via=whatsapp]");
  await page.waitForFunction(() => /WhatsApp/.test(document.querySelector("#chat-sub").textContent));
  assert.equal(await page.inputValue("#draft"), "Hallo Peter");
  await page.click("#btn-send");
  assert.match(await opened(page), /^whatsapp:.*Hallo%20Peter$/);
  await page.click("#btn-back");
  await tab(page, "contacts");
  await page.click("[data-contact=k2]");
  await page.click("[data-channel=telegram]");
  await page.fill("#draft", "Hallo Eva");
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out");
  assert.deepEqual((await calls(page, "send")).at(-1), ["send", "3", "Hallo Eva"]);
  await page.click("#btn-back");
  await tab(page, "contacts");
  await page.click("[data-contact=k3]");
  await page.click("[data-channel=telegram]");
  await page.waitForFunction(() => /nicht bei Telegram/.test(document.querySelector("#toast").textContent));
  await tab(page, "settings");
  await page.click("#go-accounts");
  await snap(page, "25-messenger");
  await page.click("[data-edit=tg]");
  await page.click("#tg-logout");
  assert.equal((await stored(page, "accounts")).some((a) => a.kind === "telegram"), false);
  assert.equal((await calls(page, "logout")).length, 1);
  return page;
});

test("Fotos an WhatsApp gehen über das Teilen-Menü des iPhones", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async (d) => { window.shared = d.files.map((f) => f.name); }; });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.setInputFiles("#pick-files", { name: "Plan EG.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await page.click("#btn-send");
  await page.waitForSelector(".bubble.out .att-file");
  assert.deepEqual(await page.evaluate(() => window.shared), ["Plan EG.pdf"]);
  return page;
});

test("Kontakte importieren, sichern und wieder einspielen", async () => {
  const page = await open(ready);
  await tab(page, "contacts");
  await page.click("#btn-import");
  await page.click("#imp-file");
  await page.setInputFiles("#file-pick", { name: "k.vcf", mimeType: "text/vcard", buffer: Buffer.from(
    "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Müller;Eva;;;\r\nFN:Eva Müller\r\nORG:Müller GmbH;\r\nitem1.TEL;type=CELL:0172 1112223\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:Jan Öz\r\nTEL:+49 40 555666\r\nEND:VCARD\r\n") });
  await page.waitForSelector("text=Jan Öz");
  assert.deepEqual((await stored(page, "contacts")).map((k) => k.phone), ["+491721112223", "+4940555666"]);
  await snap(page, "14-kontakte");
  await tab(page, "settings");
  await snap(page, "15-mehr");
  await page.click("[data-set=data] summary");
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#btn-backup")]);
  const file = path.join(require("os").tmpdir(), "os-sicherung.json");
  await download.saveAs(file);
  const other = await open(ready);
  await tab(other, "settings");
  await other.click("[data-set=data] summary");
  await other.click("#btn-restore");
  await other.setInputFiles("#file-pick", file);
  await other.waitForFunction(() => /2 Kontakte/.test(document.querySelector("#toast").textContent));
  assert.equal((await stored(other, "contacts")).length, 2);
  await other.context().close();
  return page;
});

test("Aufgaben, Termin und Tagesbriefing", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "tasks");
  await page.fill("#task-input", "Gerüst abmelden");
  await page.fill("#task-due", "2026-01-05");
  assert.equal(await page.textContent("#due-text"), "Mo., 05.01.");
  await page.press("#task-input", "Enter");
  assert.equal(await page.textContent("#due-text"), "Datum");
  await page.click("[data-cal]");
  assert.match(await page.getAttribute(".sheet a", "href"), /dates=20260105%2F20260106/);
  await page.click("[data-close]");
  await page.click("#btn-brief");
  await page.evaluate(() => { navigator.clipboard.readText = async () => "Ruhiger Tag.\n☐ Angebot Müller senden (bis 07.10.2026)\n📅 08.10.2026 09:00 – Besichtigung, Altona"; });
  await page.click("[data-ki-back]");
  const tasks = await stored(page, "tasks");
  assert.deepEqual(tasks.map((t) => [t.text, t.due]).sort(), [["Angebot Müller senden", "2026-10-07"], ["Gerüst abmelden", "2026-01-05"], ["Termin: Besichtigung, Altona", "2026-10-08T09:00"]]);
  assert.match(await page.textContent("#brief"), /Ruhiger Tag/);
  await snap(page, "16-aufgaben");
  return page;
});

test("Nach dem Wechsel zu einer anderen App ist der offene Chat samt Entwurf wieder da", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.fill("#draft", "halb fertig");
  await page.waitForTimeout(600);
  await page.reload();
  assert.equal(await page.inputValue("#draft"), "halb fertig");
  await page.click("#btn-back");
  await page.waitForSelector("text=Entwurf:");
  return page;
});

test("Diktat ohne Spracherkennung führt zur Tastatur", async () => {
  const page = await open({ ...ready, contacts: [PETER] });
  await page.evaluate(() => { dictation.blocked = true; });
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.click("#btn-mic");
  assert.match(await toastText(page), /iPhone-Tastatur/);
  assert.equal(await page.evaluate(() => document.activeElement.id), "draft");
  return page;
});

test("Start vom Home-Bildschirm: Einführung ohne Installationshinweis, Diktat über die Tastatur", async () => {
  const page = await open({ contacts: [PETER] }, { standalone: true });
  assert.equal(await page.locator(".ob-dots span").count(), 2);
  while (await page.$("#ob-next")) await page.click("#ob-next");
  assert.equal(await page.locator("[data-go=install]").count(), 0);
  await tab(page, "contacts");
  await page.click("[data-do=chat]");
  await page.click("#btn-mic");
  assert.match(await toastText(page), /iPhone-Tastatur/);
  await page.fill("#draft", "Hallo");
  await page.click("#btn-send");
  assert.match(await opened(page), /^whatsapp:/);
  return page;
});

test("Alle Bereiche passen auf kleine und große iPhones", async () => {
  let page;
  for (const width of [320, 375, 430]) {
    page = await open({ ...ready, contacts: [PETER, { id: "k2", name: "Architekturbüro Nordlicht Hamburg-Wandsbek Partnerschaft", phone: "+494055566677" }] }, { viewport: { width, height: 660 } });
    for (const name of ["contacts", "calls", "tasks", "settings", "inbox"]) {
      await tab(page, name);
      const wide = await page.evaluate(() => [...document.querySelectorAll("#app *")].filter((e) => !e.closest(".chips,.quick,.channels,svg") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName));
      assert.deepEqual(wide, [], `${name} bei ${width}px: ${wide}`);
      const small = await page.evaluate(() => [...document.querySelectorAll("input:not([type=checkbox]),textarea,select")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.id));
      assert.deepEqual(small, [], `${name}: Schrift unter 16px`);
    }
    if (width !== 430) { assert.deepEqual(page.problems, []); await page.context().close(); }
  }
  return page;
});

test("Echte Verbindung zu Telegram: Schlüsselaustausch und Antwort des Servers", async () => {
  const page = await open(ready);
  await page.click("[data-go=telegram]");
  await page.fill("#tg-id", "99999999");
  await page.fill("#tg-hash", "0123456789abcdef0123456789abcdef");
  await page.click("#tg-next");
  await page.fill("#tg-phone", "0170 0000000");
  await page.click("#tg-next");
  await page.waitForFunction(() => document.querySelector("#toast").textContent, null, { timeout: 45000 });
  assert.match(await toastText(page), /api_id oder api_hash stimmen nicht/);
  await page.waitForSelector("#tg-id");
  return page;
}, true);

(async () => {
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}/`;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  browser = await { chromium, webkit }[engine].launch();
  let failed = 0;
  const queue = [...tests];
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [name, fn] = next, current = {};
      try {
        const page = await running.run(current, fn);
        assert.deepEqual(page.problems, [], "Fehler in der Konsole");
        await page.context().close();
        console.log("ok      " + name);
      } catch (error) {
        failed++;
        console.log("FEHLER  " + name + "\n" + String(error.stack || error).split("\n").slice(0, 24).join("\n"));
        console.log("Hinweis in OS:", await toastText(current.page).catch(() => ""), "Konsole:", current.page?.problems);
        if (shots) await current.page?.screenshot({ path: path.join(shots, `fehler-${failed}.png`) }).catch(() => {});
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  await browser.close();
  server.close();
  console.log(`\n${engine}: ${tests.length - failed} von ${tests.length} bestanden`);
  process.exit(failed ? 1 : 0);
})();

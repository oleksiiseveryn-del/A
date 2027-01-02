// node --test: answers of Telegram in their original format, without a network.
import test from "node:test";
import assert from "node:assert/strict";
import { StubTelegramClient, createStub } from "@mtcute/test";
import { TelegramClient } from "@mtcute/core/client.js";
import { readFileSync } from "node:fs";
import { WebCryptoProvider } from "@mtcute/web";
import { createTelegram } from "./telegram.js";

const Long = (await import("long")).default;
const me = createStub("user", { id: 1, self: true, accessHash: Long.fromNumber(4), firstName: "Oleksii", phone: "491700000001" });
const peter = createStub("user", { id: 2, accessHash: Long.fromNumber(5), firstName: "Peter", lastName: "Muster", phone: "491711234567" });
const group = createStub("chat", { id: 9, title: "Baustelle Harburg", photo: { _: "chatPhotoEmpty" } });
const channel = createStub("channel", { id: 7, accessHash: peter.accessHash, broadcast: true, title: "Nachrichten", photo: { _: "chatPhotoEmpty" } });
const from = (id) => ({ _: "peerUser", userId: id });
const msg = (id, peerId, fromId, message, extra = {}) => createStub("message", { id, peerId, fromId, message, date: 1767000000 + id, out: fromId?.userId === 1, ...extra });

async function setup(live = false) {
  const stub = new StubTelegramClient({ disableUpdates: !live, crypto: new WebCryptoProvider({ wasmInput: new WebAssembly.Module(readFileSync("../web/mtcute.wasm")) }) });
  await stub.registerPeers(me, peter, group, channel);
  await stub.storage.self.store({ userId: 1, isBot: false, isPremium: false, usernames: [] });
  if (live) stub.onRawMessage(() => {}); // pings of the connection itself
  const events = [];
  stub.respondWith("users.getUsers", ({ id }) => id.map((u) => (u._ === "inputUserSelf" || u.userId === 1 ? me : peter)));
  const tg = await createTelegram({ client: new TelegramClient({ client: stub }), onChat: (c) => events.push(["chat", c]), onRead: (id) => events.push(["read", id]),
    onDelete: (...x) => events.push(["delete", ...x]), onEdit: (c) => events.push(["edit", c]) });
  stub.respondWith("help.getNearestDc", () => createStub("nearestDc"));
  return { stub, tg, events };
}
const settings = (muted) => createStub("peerNotifySettings", muted ? { muteUntil: 2147483647 } : {});
const dialog = (peer, topMessage, unreadCount, muted) => createStub("dialog", { peer, topMessage, unreadCount, notifySettings: settings(muted) });

test("Chatliste: Personen und Gruppen, keine Kanäle", async () => {
  const { stub, tg } = await setup();
  stub.respondWith("messages.getDialogs", (page) => createStub("messages.dialogs", page.offsetId ? {} : {
    dialogs: [dialog(from(2), 11, 3, false), dialog({ _: "peerChat", chatId: 9 }, 12, 4, true), dialog({ _: "peerChannel", channelId: 7 }, 13, 99, false)],
    messages: [msg(11, from(2), from(2), "Wann kommt der Estrich?"), msg(12, { _: "peerChat", chatId: 9 }, from(2), "Gerüst steht"), msg(13, { _: "peerChannel", channelId: 7 }, undefined, "Werbung")],
    users: [me, peter], chats: [group, channel] }));
  await stub.with(async () => {
    const chats = await tg.chats();
    assert.deepEqual(chats.map((c) => [c.remoteID, c.title, c.phone, c.isGroup, c.unreadExact, c.muted]), [["2", "Peter Muster", "+491711234567", false, 3, false], ["-9", "Baustelle Harburg", "", true, 4, true]]);
    assert.deepEqual(chats[0].messages[0], { id: "2-11", senderName: "Peter Muster", text: "Wann kommt der Estrich?", attachment: null, date: 1767000011000, isOutgoing: false });
    assert.equal(chats[1].messages[0].senderName, "Peter Muster");
  });
});

test("Verlauf mit Foto und Anruf, älteste zuerst", async () => {
  const { stub, tg } = await setup();
  const photo = createStub("photo", { id: Long.fromNumber(1), accessHash: Long.fromNumber(2), fileReference: new Uint8Array(4), dcId: 2, sizes: [{ _: "photoSize", type: "x", w: 800, h: 600, size: 1234 }] });
  stub.respondWith("messages.getHistory", () => createStub("messages.messages", { users: [me, peter], messages: [
    createStub("messageService", { id: 23, peerId: from(2), fromId: from(1), out: true, date: 1767000023, action: { _: "messageActionPhoneCall", callId: Long.ONE, duration: 28, reason: { _: "phoneCallDiscardReasonHangup" } } }),
    msg(22, from(2), from(2), "Keller", { media: { _: "messageMediaPhoto", photo } }), msg(21, from(2), from(1), "Bitte ein Foto")] }));
  await stub.with(async () => {
    const list = await tg.history("2");
    assert.deepEqual(list.map((m) => [m.id, m.isOutgoing, m.text]), [["2-21", true, "Bitte ein Foto"], ["2-22", false, "Keller"], ["2-23", true, "Anruf über Telegram, 28 Sek."]]);
    assert.equal(list[1].attachment.kind, "image");
    assert.deepEqual([list[1].attachment.src.chat, list[1].attachment.src.message], ["2", 22]);
  });
});

test("Senden geht genau einmal hinaus, unverändert", async () => {
  const { stub, tg } = await setup();
  const calls = [];
  stub.respondWith("messages.sendMessage", (data) => { calls.push(data); return createStub("updateShortSentMessage", { id: 31, out: true, pts: 2, ptsCount: 1, date: 1767000031 }); });
  await stub.with(async () => {
    const sent = await tg.send("2", "Ja, <b>Dienstag</b> & 7 Uhr *fest*");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].message, "Ja, <b>Dienstag</b> & 7 Uhr *fest*");
    assert.equal(calls[0].peer.userId, 2);
    assert.deepEqual([sent.id, sent.isOutgoing, sent.text], ["2-31", true, "Ja, <b>Dienstag</b> & 7 Uhr *fest*"]);
  });
});

test("Verständliche Meldungen", async () => {
  const { stub, tg } = await setup();
  const { tl } = await import("@mtcute/core");
  const fail = (text, code = 400) => () => { throw tl.RpcError.fromTl({ errorCode: code, errorMessage: text }); };
  stub.respondWith("messages.sendMessage", fail("USER_IS_BLOCKED"));
  stub.respondWith("contacts.resolvePhone", fail("PHONE_NOT_OCCUPIED"));
  stub.respondWith("auth.sendCode", fail("FLOOD_WAIT_600", 420));
  await stub.with(async () => {
    await assert.rejects(tg.send("2", "Hallo"), /hat Sie blockiert/);
    await assert.rejects(tg.find("+49170000"), /nicht bei Telegram/);
    await assert.rejects(tg.sendCode("+49170000"), /Pause/);
  });
});

test("Neue, geänderte, gelöschte und gelesene Nachrichten kommen sofort an", async () => {
  const { stub, tg, events } = await setup(true);
  stub.respondWith("updates.getState", () => createStub("updates.state", { pts: 0, qts: 0, date: 1, seq: 0 }));
  stub.respondWith("updates.getDifference", () => createStub("updates.differenceEmpty"));
  await stub.with(async () => {
    await tg.listen();
    const push = (update) => stub.onServerUpdate.emit(stub.createStubUpdates({ updates: [update], peers: [1, 2] }));
    push({ _: "updateNewMessage", message: msg(41, from(2), from(2), "Bin da"), pts: stub.getNextPts(), ptsCount: 1 });
    push({ _: "updateEditMessage", message: msg(41, from(2), from(2), "Bin gleich da"), pts: stub.getNextPts(), ptsCount: 1 });
    push({ _: "updateDeleteMessages", messages: [41], pts: stub.getNextPts(), ptsCount: 1 });
    push({ _: "updateReadHistoryInbox", peer: from(2), maxId: 41, stillUnreadCount: 0, pts: stub.getNextPts(), ptsCount: 1 });
    await new Promise((r) => setTimeout(r, 1200));
    assert.deepEqual(events.map((e) => [e[0], e[1].messages?.[0].text ?? e[1], e[1].fresh]), [["chat", "Bin da", true], ["edit", "Bin gleich da", undefined], ["delete", [41], undefined], ["read", "2", undefined]]);
  });
});

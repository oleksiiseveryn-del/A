// The user's own Telegram account inside OS: an official third-party client over Telegram's own
// web sockets (library mtcute). No server in between; the login stays in this browser.
// Everything that leaves this file is a plain object in the shape web/app.js uses for chats.
import { TelegramClient, WebCryptoProvider, InputMedia } from "@mtcute/web";

const ERRORS = {
  API_ID_INVALID: "api_id oder api_hash stimmen nicht. Bitte beide noch einmal kopieren.",
  PHONE_NUMBER_INVALID: "Diese Telefonnummer kennt Telegram nicht. Bitte mit Vorwahl eintippen.",
  PHONE_NUMBER_UNOCCUPIED: "Zu dieser Nummer gibt es kein Telegram-Konto.",
  PHONE_NUMBER_BANNED: "Telegram hat diese Nummer gesperrt.",
  PHONE_CODE_INVALID: "Der Code stimmt nicht.",
  PHONE_CODE_EMPTY: "Bitte den Code eintippen.",
  PHONE_CODE_EXPIRED: "Der Code ist abgelaufen. Bitte einen neuen anfordern.",
  PASSWORD_HASH_INVALID: "Das Passwort stimmt nicht.",
  PHONE_NOT_OCCUPIED: "Diese Person ist nicht bei Telegram oder hat ihre Nummer verborgen.",
  USER_PRIVACY_RESTRICTED: "Diese Person erlaubt keine Nachrichten von Unbekannten.",
  USER_IS_BLOCKED: "Diese Person hat Sie blockiert.",
  PEER_FLOOD: "Telegram bremst gerade neue Chats. Bitte später noch einmal versuchen.",
  CHAT_WRITE_FORBIDDEN: "In dieser Gruppe dürfen Sie nicht schreiben.",
};
const LOGGED_OUT = ["AUTH_KEY_UNREGISTERED", "SESSION_REVOKED", "SESSION_EXPIRED", "USER_DEACTIVATED", "AUTH_KEY_INVALID"];

function friendly(error) {
  const code = String(error?.text || (/phone number .* was not found/i.test(error?.message) ? "PHONE_NOT_OCCUPIED" : ""));
  const wait = error?.seconds || Number(code.match(/FLOOD_WAIT_(\d+)/)?.[1]);
  const known = ERRORS[code] || (/FLOOD/.test(code) ? `Telegram verlangt eine Pause${wait ? ` von ${Math.max(1, Math.ceil(wait / 60))} Min.` : ""}. Bitte später noch einmal versuchen.` : "");
  const result = new Error(known || (code ? "Telegram: " + code : error?.message || "Telegram ist nicht erreichbar."));
  result.code = code;
  result.loggedOut = LOGGED_OUT.some((x) => code.startsWith(x));
  return result;
}
const guard = (fn) => async (...args) => { try { return await fn(...args); } catch (error) { throw friendly(error); } };
const timeout = (promise, ms) => {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("Telegram antwortet nicht. Bitte die Internetverbindung prüfen.")), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

function person(user) {
  return { id: user.id, name: user.isSelf ? "Gespeichertes" : user.displayName, phone: user.phoneNumber ? "+" + user.phoneNumber.replace(/^\+/, "") : "", username: user.username || "" };
}

function attachment(message) {
  const m = message.media;
  const file = (kind, name, mime) => ({ kind, name, mime: mime || m.mimeType || "", size: m.fileSize || 0,
    src: { type: "tg", key: m.uniqueFileId, chat: String(message.chat.id), message: message.id } });
  switch (m?.type) {
    case "photo": return file("image", "Foto.jpg", "image/jpeg");
    case "voice": return file("audio", "Sprachnachricht.ogg");
    case "audio": return file("audio", m.fileName || m.title || "Audio");
    case "video": return file("video", m.fileName || "Video.mp4");
    case "document": return file(m.mimeType.startsWith("image/") ? "image" : "file", m.fileName || "Dokument");
    default: return null;
  }
}

function plainText(message) {
  const m = message.media, text = message.text || "";
  const extra = { sticker: () => m.emoji || "Sticker", contact: () => `Kontakt: ${[m.firstName, m.lastName].filter(Boolean).join(" ")} ${m.phoneNumber}`,
    location: () => `Standort: https://maps.apple.com/?q=${m.latitude},${m.longitude}`, live_location: () => `Live-Standort: https://maps.apple.com/?q=${m.latitude},${m.longitude}`,
    poll: () => "Umfrage: " + m.question, webpage: () => "" }[m?.type];
  return [text, extra?.()].filter(Boolean).join("\n");
}

// null for entries without content, such as "changed the group photo".
function toMessage(message) {
  let text = plainText(message);
  const file = attachment(message);
  if (message.isService) {
    const a = message.raw.action;
    if (a?._ !== "messageActionPhoneCall") return null;
    const missed = a.reason?._ === "phoneCallDiscardReasonMissed" || a.reason?._ === "phoneCallDiscardReasonBusy";
    text = `${a.video ? "Videoanruf" : "Anruf"} über Telegram${missed ? ", nicht angenommen" : a.duration ? `, ${a.duration < 60 ? a.duration + " Sek." : Math.round(a.duration / 60) + " Min."}` : ""}`;
  }
  if (!text && !file) return null;
  const out = message.isOutgoing || message.sender?.isSelf === true;
  return { id: `${message.chat.id}-${message.id}`, senderName: out ? "Ich" : message.sender?.displayName || message.chat.displayName, text, attachment: file, date: message.date.getTime(), isOutgoing: out };
}

const toChat = (peer, messages) => ({ remoteID: String(peer.id), platform: "telegram", title: peer.type === "user" ? person(peer).name : peer.displayName,
  phone: peer.type === "user" ? person(peer).phone : "", isGroup: peer.type !== "user", messages: messages.map(toMessage).filter(Boolean) });
// Channels only broadcast; they would bury the real conversations.
const isConversation = (peer) => peer.type === "user" ? !peer.isDeleted : ["group", "supergroup", "gigagroup"].includes(peer.chatType);

/**
 * onChat(chat): new or changed messages; chat.fresh says whether they are unread.
 * onRead(remoteID), onDelete(ids, channelID), onEdit(chat), onState(text)
 */
export async function createTelegram({ apiId, apiHash, session, wasm, onChat, onRead, onDelete, onEdit, onState, client = null }) {
  client ??= new TelegramClient({
    apiId, apiHash, storage: "os-telegram-" + session, logLevel: 0,
    crypto: new WebCryptoProvider({ wasmInput: wasm }),
    initConnectionOptions: { deviceModel: "OS auf dem iPhone", systemVersion: "Web", appVersion: "1.0", systemLangCode: "de", langCode: "de" },
    updates: { catchUp: true },
  });
  client.onError.add(() => {}); // connection errors are retried by the library
  client.onConnectionState.add((s) => onState?.(s));
  client.onNewMessage.add((m) => {
    if (!isConversation(m.chat)) return;
    const chat = toChat(m.chat, [m]);
    if (chat.messages.length) onChat({ ...chat, fresh: !chat.messages[0].isOutgoing });
  });
  client.onEditMessage.add((m) => { if (isConversation(m.chat)) onEdit(toChat(m.chat, [m])); });
  client.onDeleteMessage.add((u) => onDelete(u.messageIds, u.channelId ? String(u.channelId) : null));
  client.onHistoryRead.add((u) => { if (!u.isOutbox && !u.unreadCount) onRead(String(u.chatId)); });

  let updating = false;
  const peer = (id) => Number(id);
  // A phone that slept may hold a dead connection: try once, then reconnect.
  const lively = async (fn) => {
    try { return await timeout(fn(), 12000); } catch (error) {
      if (error?.text) throw error;
      await client.disconnect().catch(() => {});
      await client.connect();
      return timeout(fn(), 20000);
    }
  };

  // Sending is never repeated on its own, otherwise a message could arrive twice. Check the line first.
  let lastContact = 0;
  const awake = async () => {
    if (Date.now() - lastContact > 30000) await lively(() => client.call({ _: "help.getNearestDc" }));
    lastContact = Date.now();
  };

  const api = {
    // null when nobody is logged in
    me: guard(async () => {
      await timeout(client.connect(), 25000);
      try { return person(await lively(() => client.getMe())); } catch (error) { if (friendly(error).loggedOut) return null; throw error; }
    }),
    sendCode: guard(async (phone) => {
      await client.connect();
      const sent = await client.sendCode({ phone });
      return sent.type === "user" ? { done: true } : { hash: sent.phoneCodeHash, how: sent.type, length: sent.length };
    }),
    // true = logged in, false = the account also has a password
    signIn: guard(async (phone, hash, code) => {
      try { await client.signIn({ phone, phoneCodeHash: hash, phoneCode: code }); return true; } catch (error) {
        if (error?.text === "SESSION_PASSWORD_NEEDED") return false;
        throw error;
      }
    }),
    password: guard(async (password) => { await client.checkPassword(password); }),
    listen: guard(async () => { if (!updating) { await client.startUpdatesLoop(); updating = true; } }),

    chats: guard(() => lively(async () => {
      const list = [];
      for await (const d of client.iterDialogs({ limit: 80, archived: "exclude" })) {
        if (!isConversation(d.peer)) continue;
        list.push({ ...toChat(d.peer, d.lastMessage ? [d.lastMessage] : []), unreadExact: d.unreadCount, muted: !!d.isMuted });
      }
      return list;
    })),
    history: guard(async (id, limit = 50) => lively(async () => {
      const list = await client.getHistory(peer(id), { limit });
      return list.map(toMessage).filter(Boolean).reverse();
    })),
    // Chat with the person behind a phone number, even if nothing was written yet.
    find: guard(async (phone) => {
      const found = await lively(() => client.resolvePhoneNumber(phone));
      const [user] = await client.getUsers(found);
      if (!user) throw { text: "PHONE_NOT_OCCUPIED" };
      return toChat(user, await client.getHistory(found, { limit: 50 }).then((l) => [...l].reverse()));
    }),
    send: guard(async (id, text) => { await awake(); return toMessage(await timeout(client.sendText(peer(id), text), 30000)); }),
    sendFile: guard(async (id, file) => {
      await awake();
      const photo = /^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 10 * 1024 * 1024;
      const params = { fileName: file.name, fileMime: file.type || undefined };
      const media = photo ? InputMedia.photo(file, params) : /^video\/mp4/.test(file.type) ? InputMedia.video(file, params) : InputMedia.document(file, params);
      const sent = await client.sendMedia(peer(id), media);
      return `${sent.chat.id}-${sent.id}`;
    }),
    download: guard(async (src, mime) => {
      const [message] = await client.getMessages(peer(src.chat), [src.message]);
      if (!message?.media) throw new Error("Die Datei gibt es in Telegram nicht mehr.");
      return new Blob([await client.downloadAsBuffer(message.media)], { type: mime });
    }),
    read: guard((id) => client.readHistory(peer(id))),
    logout: guard(() => timeout(client.logOut(), 8000)),
    close: () => client.destroy().catch(() => {}),
  };
  return api;
}

# OS – Kontakte, Nachrichten, Anrufe und Aufgaben in einer iPhone-App

**HSD Hamburg GmbH** · Merckmannstraße 30 · 20539 Hamburg

**App öffnen: https://oleksiiseveryn-del.github.io/A/**

## Aufs iPhone legen

1. Den Link in **Safari** öffnen.
2. Auf **Teilen** tippen (bei neueren iPhones hinter den drei Punkten), dann **Zum Home-Bildschirm** und **Hinzufügen**.
3. OS ab jetzt über das rote Symbol starten.

Safari und die App am Home-Bildschirm haben getrennte Speicher. Bereits angelegte Daten ziehen über
**Mehr → Daten sichern und löschen** um: in Safari sichern, in der App einspielen.

## Was OS kann

| Bereich | Funktion |
|---|---|
| **Telegram direkt** | Ihr eigenes Telegram-Konto in OS: alle Chats live, sofort senden und empfangen, Fotos und Dokumente, ohne zweite App |
| **Nachrichten** | Kontakt wählen, Text schreiben, Weg wählen: WhatsApp, SMS, Telegram, Signal, E-Mail, Instagram, Messenger. OS öffnet die App mit dem fertigen Text, dort noch einmal „Senden“ tippen. Bei Signal, Instagram und Messenger wird der Text kopiert und dort eingesetzt. |
| **Fotos und Dokumente** | Über das Teilen-Menü des iPhones an jeden Messenger |
| **KI** | Drei Antwortvorschläge, Text verbessern, Aufgaben und Termine erkennen, Gesprächsprotokoll, Foto prüfen, Tagesbriefing. Läuft über Ihr Claude-Abo, ohne Schlüssel |
| **Kontakte** | Anlegen, bearbeiten, löschen, vom iPhone importieren, einladen |
| **Anrufe** | Telefon, Videoanruf und Sprachanruf per Link (Kunde braucht keine App), Anrufliste, Gesprächsnotiz |
| **Aufgaben** | Mit Fälligkeit, in den Kalender eintragen |
| **Telegram-Bot** | Kunden schreiben Ihrem Firmen-Bot, Sie lesen und antworten direkt in OS |
| **Sprache** | Diktieren und Nachrichten vorlesen lassen (Deutsch, Ukrainisch, Russisch, Polnisch, Englisch) |

## Was nicht geht und warum

Apple erlaubt keiner App, Nachrichten aus WhatsApp, Signal, iMessage oder Instagram mitzulesen. Antworten Ihrer
Kunden kommen deshalb in der jeweiligen App an. Für die KI: Nachricht dort kopieren und in OS auf
**Nachricht einsetzen** tippen.

Direkt in OS senden und empfangen Sie auf drei Wegen:

- **Telegram-Konto** (kostenlos, empfohlen): *Mehr → Messenger verbinden → Telegram verbinden*. Einmalig auf
  <https://my.telegram.org/apps> einen Zugang anlegen (App title `OS`, Short name `oshamburg`), `api_id` und `api_hash`
  in OS einsetzen, dann mit Handynummer und Code anmelden. Die Anmeldung bleibt auf dem iPhone, OS steht in Telegram unter
  *Einstellungen → Geräte*. Nachrichten kommen an, solange OS geöffnet ist; Mitteilungen zeigt weiter die Telegram-App.
  Kanäle blendet OS aus.
- **Telegram-Bot** (kostenlos): ein eigenes Firmen-Konto, der Kunde muss zuerst schreiben. Telegram hebt Nachrichten
  24 Stunden auf, den Bot nur auf einem Gerät verbinden.
- **Eigener Server** mit Matrix und Bridges: bringt WhatsApp, Signal, Instagram und Messenger komplett in OS. Die Kopplung
  ist von WhatsApp nicht offiziell vorgesehen, im Extremfall kann WhatsApp die Nummer sperren.

Am Home-Bildschirm gibt es in Web-Apps keine Spracherkennung von Apple. Zum Diktieren dient dort das Mikrofon der
iPhone-Tastatur.

## KI über das Claude-Abo

Im Chat **Antwort mit KI** tippen. OS kopiert den Chat und öffnet den
[OS KI-Assistenten](https://claude.ai/artifact/8ca7DPy66ztKt5MrnoNy7U). Dort ins Feld tippen, *Einsetzen* wählen, starten,
Ergebnis kopieren und in OS auf **Antwort der KI einsetzen** tippen. Beim ersten Mal bei Claude anmelden und der Seite
die Nutzung erlauben. Mit einem Anthropic-Entwicklerkonto (kostet extra) erscheinen Vorschläge automatisch:
*Mehr → KI vollautomatisch*.

## Datenschutz

- Kontakte, Chats, Anrufe und Aufgaben liegen nur auf Ihrem iPhone. Regelmäßig eine Sicherung erstellen.
- Chat-Inhalte gehen nur an die KI, wenn Sie den Text dort einsetzen (oder einen eigenen Schlüssel hinterlegen).
- Videoanrufe laufen über den öffentlichen Jitsi-Server meet.ffmuc.net (Freifunk München). Für volle Kontrolle einen
  eigenen Server unter *Mehr → Videoanrufe* eintragen.

## Prüfung

Die Telegram-Verbindung liegt in `telegram/` (Bibliothek [mtcute](https://github.com/mtcute/mtcute), MIT) und wird mit
`cd telegram && npm ci && npm test && npm run build` geprüft und nach `web/telegram.js` gebaut.
`node tests/web.test.js` spielt alle Abläufe durch. Vor jeder Veröffentlichung läuft das in Apples
Browser-Technik (WebKit), zusätzlich in Safari auf einem iPhone-Simulator. Neue Versionen (Nummer in `web/app.js` und
`web/version.json`, Cache-Name in `web/sw.js`) sind nach wenigen Minuten online, OS zeigt dann einen Hinweis.

## Eigener Server mit einem Befehl (`server/install.sh`)

Das Skript richtet auf einem frischen Server alles ein: Matrix-Server (Synapse + PostgreSQL), HTTPS,
Bridges für **WhatsApp, Signal, Instagram, Facebook Messenger** und einen eigenen **Jitsi-Videoserver**.

**1. Server mieten** (z. B. Hetzner Cloud, Standort Deutschland): Ubuntu 24.04, mindestens 2 vCPU / 4 GB RAM
(ca. 5–10 €/Monat, aktuellen Preis beim Anbieter prüfen). Die IP-Adresse notieren.

**2. Zwei DNS-Einträge** beim Domain-Anbieter (Beispiel Domain `hsd-hamburg.de`):

| Typ | Name | Wert |
|---|---|---|
| A | `matrix` | IP-Adresse des Servers |
| A | `jitsi` | IP-Adresse des Servers |

**3. Installieren** – in der Server-Konsole des Anbieters (im Browser, auch am iPhone) als root:

```bash
curl -fsSL https://raw.githubusercontent.com/oleksiiseveryn-del/A/claude/unified-messenger-iphone-app-67g1uc/server/install.sh -o install.sh
bash install.sh
```

Das Skript fragt nach Domain, Benutzername und Passwort, prüft die DNS-Einträge und installiert alles
(10–20 Minuten). Am Ende zeigt es genau, was in OS einzutragen ist:

- **OS → Mehr → Messenger verbinden → Eigenen Server verbinden:** Server `matrix.hsd-hamburg.de`, Benutzername, Passwort
- **OS → Mehr → Videoanrufe → Eigener Server:** `jitsi.hsd-hamburg.de`

**4. Messenger koppeln:** OS → Mehr → Messenger verbinden → Ihr Server → **Messenger koppeln** → WhatsApp / Signal / …
WhatsApp wird per 8-stelligem Code gekoppelt (WhatsApp → Verknüpfte Geräte → Gerät hinzufügen →
„Stattdessen mit Telefonnummer verknüpfen“) – das funktioniert auf demselben iPhone. OS nimmt die
Einladungen der Bridges automatisch an; alle Chats erscheinen im Posteingang.

Update später: `bash install.sh` erneut ausführen (Passwörter und Daten bleiben erhalten).
Grundlage: das gepflegte Projekt [matrix-docker-ansible-deploy](https://github.com/spantaleev/matrix-docker-ansible-deploy).

## Native iPhone-App (optional, braucht ein Apple-Entwicklerkonto)

GitHub stellt für öffentliche Repositories kostenlose Mac-Server bereit. Der Ablauf
`.github/workflows/ios.yml` baut und testet die App bei jeder Änderung automatisch.

Für die Installation über **TestFlight** (einmalig, alles im Browser, auch unter Windows):

1. **Apple Developer Program** beitreten: <https://developer.apple.com/programs/> (99 €/Jahr,
   als Firma mit D-U-N-S-Nummer).
2. In **App Store Connect** → *Apps* → „+“ → neue App: Bundle-ID
   `de.hsd-hamburg.UniMessenger`, Name z. B. „OS – HSD Hamburg“ (der Name im App Store muss weltweit eindeutig sein;
   auf dem Home-Bildschirm erscheint immer „OS“).
3. App Store Connect → *Benutzer und Zugriff* → *Integrationen* → **API-Schlüssel** erzeugen
   (Rolle „App-Manager“), `.p8`-Datei herunterladen, *Key ID* und *Issuer ID* notieren.
4. Auf GitHub: Repository → *Settings → Secrets and variables → Actions* → vier Secrets anlegen:

   | Name | Inhalt |
   |---|---|
   | `ASC_KEY_ID` | Key ID des API-Schlüssels |
   | `ASC_ISSUER_ID` | Issuer ID |
   | `ASC_KEY_P8` | kompletter Inhalt der `.p8`-Datei |
   | `APPLE_TEAM_ID` | Team-ID (developer.apple.com → Membership) |

5. GitHub → *Actions* → **iOS-App** → *Run workflow* → Haken bei „Nach TestFlight hochladen“.
6. Nach ca. 15–30 Minuten erscheint der Build in der **TestFlight-App** auf dem iPhone.
   Mitarbeiter lädt man dort per E-Mail ein.

Signierung und Zertifikate erledigt Xcode in der Cloud automatisch über den API-Schlüssel.

### Mit eigenem Mac (optional)

```bash
brew install xcodegen && xcodegen generate && open UniMessenger.xcodeproj
```

## Projektstruktur

```
project.yml                      XcodeGen-Projektdefinition (iOS 17, SwiftUI)
web/                             die App OS (Web-App für Safari und Home-Bildschirm)
telegram/                        Verbindung zum eigenen Telegram-Konto, gebaut nach web/telegram.js
tests/                           Prüfung der Web-App: WebKit und echter iPhone-Simulator
artifact/                        KI-Assistent auf claude.ai (läuft über das Claude-Abo)
.github/workflows/               Cloud-Build der iOS-App (+ TestFlight) und Veröffentlichung der Web-App
UniMessenger/
  App/UniMessengerApp.swift      Einstieg, Abruf alle 20 s solange die App offen ist
  Models/Models.swift            Platform, Conversation, Message, Account, Priority
  Services/
    MessengerConnector.swift     gemeinsame Schnittstelle aller Messenger + HTTP-Helfer
    MessageHub.swift             zentraler Speicher: Abruf, Zusammenführen, Senden, Triage
    Connectors/
      MatrixConnector.swift      Matrix Client-Server-API (/sync, /send, Lesebestätigung)
      TelegramBotConnector.swift Telegram Bot API (getUpdates, sendMessage)
      DemoConnector.swift        Beispieldaten
  AI/
    ClaudeClient.swift           Claude Messages API (strukturierte JSON-Ausgabe)
    ReplyAssistant.swift         Prompts: Vorschläge, Überarbeiten/Übersetzen, Triage
  Storage/                       Schlüsselbund, Einstellungen, lokale Ablage
  Views/                         Posteingang, Chat mit KI-Leiste, Konten, Einstellungen
UniMessengerTests/               Unit-Tests
```

Ein neuer Messenger wird angebunden, indem man `MessengerConnector` implementiert
(`connect`, `fetchUpdates`, `send`) und ihn in `MessageHub.makeConnector` einträgt.

# Stahlbau- und Architektur-Konverter

Werkzeug der **HSD Hamburg GmbH** (Merckmannstraße 30, 20539 Hamburg, Tel. 040 18124794)
für die Skizzenphase: Bauteilachsen zeichnen, Profile nach DIN EN 1993-1-1 vorbemessen,
Architektur- und Betonbauteile erfassen, Bewehrung erzeugen sowie Zeichnungen,
Mengen und Kosten für das Leistungsverzeichnis ausgeben.

Reines HTML, CSS und JavaScript – kein Übersetzungslauf, keine Installation,
kein Internetzugang im Betrieb. three.js r128 liegt unter `js/vendor/` bei.

## Betrieb

| Weg | Vorgehen |
|---|---|
| **Am Rechner** | `index.html` im Browser öffnen |
| **Im Firmennetz** | Ordner auf einen Webserver legen; die Anwendung meldet einen Service Worker an und läuft danach **ohne Netz** weiter |
| **Auf dem iPad** | Adresse in Safari öffnen → **Teilen ↗ → Zum Home-Bildschirm**; die Anwendung startet als eigenes Symbol ohne Browserleiste |
| **Als eine Datei** | `node tools/einzeldatei.js` erzeugt `stahlbau-konverter.html` mit allem darin – zum Weitergeben per AirDrop, Mail oder USB-Stick |
| **Auf Windows** | eigenes Programm mit deutschem Menü, Windows-Datei-Dialogen, Drucken und PDF – siehe `desktop/README.md` |

## Bedienung auf dem Tablet

| Geste | Wirkung |
|---|---|
| Antippen | Punkt setzen (zeichnen, Auflager, Last, Bauteil, Betonteil) |
| Wischen | Modell drehen |
| Aufziehen mit zwei Fingern | vergrößern und verkleinern |
| Schieben mit zwei Fingern | Ausschnitt verschieben |

Der Apple Pencil arbeitet wie der Finger. Breite Tabellen lassen sich waagerecht
schieben; Bedienelemente sind mindestens 44 pt hoch und Eingabefelder mindestens
16 px groß, damit iOS beim Antippen nicht hineinzoomt.

## Was ausgegeben wird

| Ausgabe | Format |
|---|---|
| Leistungsverzeichnis | CSV (Semikolon, Dezimalkomma, UTF-8 mit BOM) für Excel und Numbers |
| Wandansicht, Grundriss, Schalplan, Schalplan-Übersicht, Bewehrungsplan, Deckenplan, Positionsplan | SVG im Blatt A4 quer mit Schriftfeld |
| Biegedaten für die Biegerei | JSON für `python/hsd_bewehrung` |
| Projektdatei | JSON mit dem vollständigen Modell |
| Aufmaß und Bautagebuch | CSV sowie Aufmaßblatt und Tagesbericht als SVG im Blatt A4 quer |
| Koordinationsmodell | IFC4 nach ISO 16739 (OpenBIM) mit Eigenschaftssätzen; Kollisionsbefunde als CSV |
| Zeichnung für CAD | DXF R12 (AC1009) als Grundriss oder räumliches Modell, in Metern oder Millimetern, Ebenen nach Bauteilart, mit Bemaßung und Beschriftung |
| Bestandsaufnahme | Wände aus der Punktwolke als CSV mit Modell- und Scankoordinaten |
| Tiefbau | Lageplan, Höhenplan mit Massenlinie und Querprofilblätter als SVG; Massen und Kostenschätzung als CSV |
| Anschlüsse | Anschlussblatt mit Skizze und Nachweisprotokoll als SVG; Einzelnachweise als CSV |
| Geländemodell | Geländeplan mit Höhenlinien als SVG; Höhenpunkte, Kennwerte und Aushub als CSV |
| Fertigteile | Fertigteilblatt mit Ansicht, Querschnitt und Transportdaten als SVG; Elementliste, Fahrten, Montage und Kosten als CSV |
| Baustellenlogistik | Baustelleneinrichtungsplan und Balkenplan als SVG; Kranprüfung, Flächenbedarf und Bauzeitenplan als CSV |
| Fassade | Fassadenblatt mit Ansicht und Regeldetails als SVG; Felder, Nachweise, Wärmeschutz, Mengen und Kosten als CSV |
| Visuelles Skripten | Knoten, Verbindungen, angezeigte Werte und erzeugte Bauteile als CSV; die Bauteile selbst gehen ins Modell |
| Papier und PDF | über *Drucken*; aus dem Blattfenster kommt das Blatt allein auf das Papier |

**↗ Weitergeben** übergibt die zuletzt erzeugte Datei an das Systemmenü des Geräts
(AirDrop an ein anderes iPad, Mail, *In Dateien sichern*). Der Knopf erscheint nur
auf Geräten, die das beherrschen. Für die Weiterarbeit auf einem zweiten Tablet
ist die **Projektdatei** der Weg; *Projekt speichern* legt den Stand nur im Browser
des jeweiligen Geräts ab.

## Aufbau

```
index.html                Oberfläche
css/styles.css            Gestaltung einschließlich Tabletbetrieb
manifest.webmanifest      Angaben für den Home-Bildschirm
sw.js                     Service Worker für den Betrieb ohne Netz
icons/                    App-Symbole (erzeugt mit tools/icons.py)
js/
  steel-database.js       Profiltabellen
  materials.js            Baustoffe, Rohdichten, Wärmeleitfähigkeiten
  architecture.js         Architektur-Bauteile, Öffnungen
  stairs.js               Treppen nach DIN 18065
  concrete.js             Betonbauteile, Betondeckung, Mengen
  rebar.js                Regelbewehrung, Stahlliste, Bewehrungsplan
  autorebar.js            Mindestbewehrung nach DIN EN 1992-1-1 Abschnitt 9
  formwork.js             Schalflächen, Schalplan
  gridplan.js             Achsraster, Positionsplan
  slabplan.js             Deckenebenen, Deckenplan
  floorplan.js            Grundriss, Räume nach DIN 277
  elevation.js            Blattaufbau, Maßketten, Maßstäbe
  profile-geometry.js     Querschnittsgeometrie für das 3D-Modell
  calculator.js           Nachweise nach DIN EN 1993-1-1
  truss-solver.js         Stabkräfte, eben und räumlich
  scene3d.js              3D-Fenster, Maus- und Fingerbedienung
  app.js                  Steuerung der Oberfläche
  measure.js              Aufmaß nach VOB/B § 14 mit den Regeln der VOB/C
  sitelog.js              Bautagebuch mit Tagesbericht
  attributes.js           Bauteilattribute: Feuerwiderstand, Baustoff, Gewerk
  clash.js                Kollisionsprüfung im Koordinationsmodell
  ifc.js                  IFC-Export nach ISO 16739 (IFC4)
  dxf.js                  DXF-Export R12 für AutoCAD, Allplan und andere CAD
  pointcloud.js           Punktwolken lesen (LAS, PLY, PTS, XYZ), Schnitt, Wanderkennung
  civil.js                Tiefbau: Trassierung, Gradiente, Querprofile, Erdmassen
  civilplan.js            Lageplan, Hoehenplan mit Massenlinie, Querprofilblaetter
  connections.js          Anschluesse nach DIN EN 1993-1-8 (Schrauben, Naehte, T-Stummel)
  connectionplan.js       Anschlussblatt mit Skizze und Nachweisprotokoll
  terrain.js              Geländemodell: Vermaschung, Hoehenlinien, Volumen
  precast.js              Fertigteile: Geometrie, Gewichte, Transport, Montage
  precastplan.js          Fertigteilblatt mit Ansicht, Querschnitt und Daten
  site.js                 Baustellenlogistik: Kran, Einrichtung, Bauzeitenplan
  siteplan.js             Baustelleneinrichtungsplan und Balkenplan
  facade.js               Fassade: Raster, Wind, Glas nach DIN 18008, Profile, U-Wert
  facadeplan.js           Fassadenblatt: Ansicht, Horizontal- und Vertikalschnitt
  vscript.js              Visuelles Skripten: Knoten, Auswertung, Formelrechner
  vscriptview.js          Zeichenfläche des Graphen und Vorschau der Geometrie
  cad.js                  CAD-Kern: Objektfang, Spuren, Eingabe, Befehle, Ändern
  cadview.js              Fangmarken, Spuren, Fadenkreuz und Auswahlrahmen am Bildschirm
  annotate.js             Bemaßung und Text nach DIN 406-11
python/                   Bewehrung und Herstellungsunterlagen (46 Prüfungen)
desktop/                  Windows-Anwendung (Electron) – siehe desktop/README.md
tools/
  einzeldatei.js          baut stahlbau-konverter.html
  desktop-vorbereiten.js  legt die Oberfläche für das Windows-Fenster ab
  icons.py                erzeugt die App-Symbole und icon.ico
  wine-rcedit64.sh        Behelf für den Windows-Bau auf Linux
```

## Zeichnen wie im CAD

Die Skizze ist keine Klickfläche mehr, sondern eine **Zeichenfläche mit
Befehlszeile** – die Bedienung, die man aus AutoCAD kennt. Drei Dinge
unterscheiden ein Zeichenprogramm vom bloßen Anklicken: man trifft genau, man
kann jedes Maß eintippen statt zu zielen, und man ändert Vorhandenes, statt es
neu zu zeichnen.

### Objektfang

| Marke | Fang | Rang |
|---|---|---|
| Quadrat | **Endpunkt** | höchster |
| Dreieck | **Mittelpunkt** | |
| Kreuz | **Schnittpunkt** | |
| Kreis | **Zentrum** | |
| Winkel | **Lot** (vom zuletzt gesetzten Punkt) | |
| Raute | **Viertelpunkt** | |
| Sanduhr | **Nächster** | niedrigster |

Liegen mehrere Fangpunkte im Umkreis, gewinnt der höhere Rang – ein Endpunkt
geht vor einem Lot, ein Lot vor „Nächster". Der Umkreis gilt in **Bildpunkten**,
nicht in Metern: der Fang reicht bei jedem Zoom gleich weit. Welche Fangarten
gelten, steht hinter **OFANG → wählen…**.

Der **Fang auf das Raster** (Schalter FANG) ist kein Objektfang: er zieht den
Zeiger immer auf die nächste Rasterstelle, nicht nur im Umkreis – wie in
AutoCAD. Jeder Objektfang geht ihm vor.

### Spuren und Eingabe

**ORTHO** lässt nur 0° und 90° zu, **POLAR** jeden Vielfachen des eingestellten
Schritts; die Spurlinie läuft über die ganze Fläche, Länge und Winkel stehen am
Zeiger (Schalter **DYN**). Punkte lassen sich eintippen:

| Eingabe | Bedeutung |
|---|---|
| `12,5 8` oder `12,5; 8` | absolute Koordinaten |
| `@3;4` | relativ zum letzten Punkt |
| `@5<45` oder `5<45` | relativ, polar: Länge und Winkel |
| `5` | nur Länge – die Richtung kommt vom Zeiger oder der Spur |

**Das Komma ist Dezimaltrennzeichen**, wie überall in diesem Programm: `3,4` ist
drei Komma vier. Koordinaten werden mit **Semikolon oder Leerzeichen** getrennt,
wie in der deutschen Tabellenkalkulation. Wer aus AutoCAD `3,4` für zwei
Koordinaten gewohnt ist, bekommt einen Hinweis statt eines stillen Fehlschlags.

### Befehle

Deutsche Namen mit den gewohnten Kürzeln – englische Kürzel gehen ebenso, wer
`L`, `M`, `CP`, `TR`, `O`, `F` gewohnt ist, muss nicht umlernen. `?` zeigt alle.

| | Befehl | Kürzel |
|---|---|---|
| Zeichnen | Linie · Rechteck · Polygon | `L` · `RE` · `POL` |
| Ändern | Verschieben · Kopieren · Drehen · Spiegeln | `V`/`M` · `KO`/`CP` · `DH`/`RO` · `SP`/`MI` |
| | Versetzen · Stutzen · Dehnen · Ecke | `VT`/`O` · `ST`/`TR` · `DE`/`EX` · `EC`/`F` |
| | Reihe · Löschen | `AR` · `LÖ`/`E` |
| Messen | Messen · Fläche | `ME`/`DI` · `FL` |
| Sonstiges | Zurück · Wiederherstellen · Zoom Grenzen | `Z`/`U` · `W` · `ZG` |

**Linie, Rechteck und Polygon zeichnen das, was der Zeichenmodus eingestellt
hat**: im Modus *Stab* einen Stahlstab, im Modus *Bauteil* eine Wand, im Modus
*Betonteil* ein Betonbauteil. Der Befehl kennt die Bauteilarten nicht selbst.

### Auswählen

Anklicken wählt ein Objekt, Umschalt nimmt dazu. Ein Rahmen **von links nach
rechts** ist ein **Fenster** (blau, nur was ganz darin liegt), **von rechts nach
links** ein **Kreuzen** (grün gestrichelt, alles Berührte) – die Zugrichtung
wird am Bildschirm abgelesen, nicht in der Zeichnung. `alle` in der Befehlszeile
wählt alles der Arbeitsebene. Wer erst wählt und dann den Befehl aufruft, wird
nicht noch einmal gefragt; nach einem fertigen Befehl wird die Auswahl
aufgehoben.

### Griffe

Ein gewähltes Objekt zeigt **Griffe**: blaue Quadrate an beiden Enden und in der
Mitte. Fährt der Zeiger darüber, wird der Griff warm; ein Klick fasst ihn an,
ein zweiter schreibt den Zug fest. Esc bricht ab, die **Leertaste wechselt die
Betriebsart**:

| Betriebsart | was geschieht |
|---|---|
| **Strecken** | nur der angefasste Punkt wandert, der Rest bleibt stehen |
| **Verschieben** | die ganze Auswahl wandert mit |
| **Drehen** | die Auswahl dreht sich um den Griff |
| **Skalieren** | die Auswahl wird vom Griff aus gestreckt |
| **Spiegeln** | der Griff und der Zielpunkt bilden die Achse |

**Griffe an derselben Stelle gehören zusammen.** An einem Fachwerkknoten treffen
sich vier Stäbe; fasst man dort an, gehen alle vier mit – sonst risse das
Tragwerk auseinander. Der Zielpunkt lässt sich wie überall eintippen
(`@0;-3`, `@5<45`), es gelten Objektfang, Ortho und Polarspur, und die
Vorschau zeigt vor dem Festschreiben, was herauskommt.

### Bemaßung und Text

Maße, Texte und Hinweislinien sind **Zeichenobjekte**: sie gehören zum Projekt,
stehen in der Projektdatei, lassen sich wählen, mit Griffen versetzen und gehen
in den DXF-Export mit.

| Befehl | Kürzel | was entsteht |
|---|---|---|
| Maß | `BM`/`DLI` | Längenmaß; ob waagerecht oder senkrecht gemessen wird, entscheidet die Richtung, in die man die Maßlinie zieht |
| Maß ausgerichtet | `BMA`/`DAL` | parallel zur gemessenen Strecke – der wahre Abstand |
| Maßkette | `BMK`/`DCO` | mehrere Maße auf einer Linie, auf Wunsch mit Gesamtmaß darunter |
| Winkelmaß | `BMW`/`DAN` | Bogen zwischen zwei Schenkeln |
| Koordinatenmaß | `KM` | Rechts- oder Hochwert an einem Punkt, mit Fahne |
| Höhenkote | `HK` | Dreieck mit Höhenangabe, wie im Schnitt |
| Text | `T` | freier Text an einem Punkt |
| Hinweislinie | `HL`/`LE` | Text mit Fahne auf einen Punkt – für Positionsnummern |

**Darstellung nach DIN 406-11**: die Maßlinie läuft parallel zum gemessenen
Abstand, die Maßhilfslinien stehen senkrecht darauf und ragen darüber hinaus,
die Maßzahl steht **über** der Maßlinie. Als Begrenzung ist im Bauwesen der
**Schrägstrich** eingestellt, der Pfeil des Maschinenbaus ist wählbar. Die
Maßzahl wird nie auf den Kopf gestellt: sie ist immer von unten oder von rechts
zu lesen.

**Die Texthöhe gilt in Metern** und ist damit maßstabsecht – 0,25 m sind bei
1:50 fünf Millimeter auf dem Blatt. Einheit (m, cm, mm) und Nachkommastellen
der Maßzahl sind einstellbar.

**Eine Maßzahl lässt sich nicht überschreiben.** Sie wird aus den Punkten
gerechnet, die sie verbindet. Ein Maß, das etwas anderes sagt als die Zeichnung,
ist der häufigste Fehler in einer Bauzeichnung – deshalb gibt es ihn hier nicht.
Ein Zusatz davor oder dahinter (`OK FFB`, `RF`) ist möglich, die Zahl bleibt
gerechnet. Fasst man eine Maßlinie mit dem Griff an, verschiebt sich nur sie;
fasst man einen Messpunkt an, ändert sich die Maßzahl mit.

**Höhenkoten stehen immer in Metern mit drei Nachkommastellen** (DIN 1356-1),
unabhängig von der eingestellten Maßeinheit – eine Höhenkote in Zentimetern gibt
es auf keiner Bauzeichnung.

**Im DXF** liegen Maßlinien, Maßhilfslinien und Beschriftung auf eigenen Ebenen
(`BEMASSUNG`, `BEMASSUNG_HILFSLINIE`, `BESCHRIFTUNG`) und werden **aufgelöst**
ausgegeben – als Linien und Texte, nicht als DIMENSION-Element, das in R12 einen
eigenen Block bräuchte. Umlaute werden dabei umschrieben (`Stütze` → `Stuetze`),
Grad, Plus-Minus und Durchmesser als R12-Steuerfolgen (`%%d`, `%%p`, `%%c`) –
so kommt der Text in jedem Programm gleich an. Im Programm selbst und auf allen
A4-Blättern bleiben die Umlaute erhalten.

### Tasten

`F3` Objektfang · `F7` Raster · `F8` Ortho · `F9` Fang · `F10` Polar ·
`F12` dynamische Eingabe · `Esc` bricht ab · `Enter` wiederholt
den letzten Befehl · `Entf` löscht die Auswahl · `Strg+Z` / `Strg+Y` nehmen
zurück und stellen wieder her. Ein Buchstabe springt in die Befehlszeile.

**Nicht enthalten**: Bögen, Kreise und Splines als Zeichenobjekte – das Modell
dieser Anwendung kennt nur gerade Bauteile; deshalb bildet „Ecke" den
Schnittpunkt (Halbmesser null) und keinen Rundungsbogen. Ebenso fehlen
Schraffuren, Blöcke, externe Referenzen, Layoutbereiche, Radien- und
Durchmessermaße (das Modell kennt keine Bögen), Toleranz- und Passmaße,
mehrzeiliger Absatztext mit Umbruch sowie das Lesen und Schreiben von DWG –
ausgegeben wird **DXF R12**, das jedes CAD liest.

## Anschlüsse

Das Register **Anschlüsse** rechnet die Verbindung nach **DIN EN 1993-1-8**
mit deutschem NA (γM0 = 1,00 · γM2 = 1,25):

| Nachweis | Abschnitt |
|---|---|
| Abscheren F_v,Rd = α_v · f_ub · A / γM2 | Tab. 3.4 |
| Lochleibung F_b,Rd = k₁ · α_b · f_u · d · t / γM2 | Tab. 3.4 |
| Zug F_t,Rd = 0,9 · f_ub · A_s / γM2 und Durchstanzen B_p,Rd | Tab. 3.4 |
| Rand- und Lochabstände e₁, e₂, p₁, p₂ | Tab. 3.3 |
| Nettoquerschnitt N_u,Rd = 0,9 · A_net · f_u / γM2 | Gl. (6.7) |
| Blockversagen V_eff,1,Rd | Abs. 3.10.2 |
| Kehlnaht f_vw,d = (f_u/√3)/(β_w · γM2) | 4.5.3.3 |
| Stirnplatte: T-Stummel, Modi 1 bis 3 | Tab. 6.2 |

Drei Anschlussarten: Fachwerkstab am Knotenblech **geschraubt** und
**geschweißt** sowie **Stirnplattenstoß**. Die Stabkraft kommt aus der
Berechnung des Tragwerks; „Schrauben ermitteln" sucht die kleinste
Schraubenzahl, mit der alle Nachweise erfüllt sind (mindestens zwei).
Jeder Anschluss lässt sich als **Anschlussblatt** mit Skizze,
Schraubenbild, Maßen und Nachweisprotokoll ausgeben.

**Nicht geführt**: gleitfeste Verbindungen (GV/GVP) und ihre Vorspannung,
Langlöcher, Passschrauben, Schraubengruppen nach Tab. 6.6 (jede Reihe wird
für sich gerechnet), die Nachweise des Stützenstegs, Steifen und Rippen,
Ermüdung und Brandfall. Die Nachgiebigkeit nach Abs. 6.3 wird nicht
bestimmt – der Anschluss ist im Tragwerk als gelenkig oder biegesteif
abzubilden.

## Bauen im Bestand

Das Register **Bestand** liest die Punktwolke des 3D-Laserscans und macht daraus
eine Bestandsaufnahme:

| Schritt | Was geschieht |
|---|---|
| Scan laden | **LAS** 1.0–1.4 (Punktformate 0–8), **PLY** (ascii, binary little endian), **PTS**, **XYZ/ASC/TXT/CSV**. Beim Einlesen wird ein **Bezugspunkt** abgezogen und mitgeführt – er ist der Projektnullpunkt und gehört nach DIN 18710-1 in jede Weitergabe |
| Rasterfilter | je Würfel bleibt ein Punkt; große Wolken werden damit darstellbar, ohne dass die Form verloren geht |
| Höhenschnitt | alle Punkte in einem Höhenband – der Grundriss des Bestands, im Skizzenfenster als Vorlage zum Darüberzeichnen |
| Wände erkennen | Geraden über das Häufungsverfahren nach Hough, Nachführung über die Trägheitsachse, Zerlegung in Abschnitte, Paarung gegenüberliegender Flächen zu Wänden mit Achse und Dicke |
| Wände übernehmen | die erkannten Wände werden Bauteile im Modell und laufen in Mengen, Pläne, IFC und DXF weiter |

**Nicht gelesen**: LAZ (gepackt), E57 und die Hausformate der Scanner (Faro `.fls`,
Leica `.ptx`-Projekte, Trimble `.rwp`) – diese Programme geben auf Wunsch LAS, PTS
oder PLY aus. **Nicht erkannt**: Rundungen, im Aufriss schräge Wände, Stützen und
Wände hinter Einbauten. Die Punktwolke wird **nicht** in der Projektdatei
gespeichert; sie ist nach dem Öffnen neu zu laden. Das Ergebnis der Erkennung ist
ein Vorschlag für die Bestandsaufnahme und **ersetzt das Aufmaß vor Ort nicht**.

## Betonfertigteile

Das Register **Fertigteile** führt das Element als Bauteil, als Ladung und
als Kranhub an derselben Geometrie:

| Schritt | Rechenweg |
|---|---|
| Geometrie | Regelquerschnitte mit Hohlräumen: Hohlplatte (Kerne), Doppel-T (Rippen als Trapez), Doppelwand, Elementdecke, Sandwich, Stütze, Binder, Satteldachbinder, Treppenlauf, Köcher |
| Massen | Wichte 25 kN/m³ (DIN EN 1991-1-1, Tab. A.1); **Transportgewicht und Endgewicht getrennt** – bei Doppelwand und Elementdecke kommt der Ortbeton erst auf der Baustelle dazu |
| Anschlagen | F = m · g · ψ_dyn · ψ_haft / (n · cos α), zusätzlich der Fall „nur zwei Anker tragen" |
| Transport | Prüfung gegen Breite 2,55 m, Höhe 4,00 m, Länge 16,50 m und 40 t; darüber Großraum- und Schwertransport nach § 29 Abs. 3 und § 46 StVO |
| Fahrten | Fertigteile werden **gestapelt** geladen: maßgebend sind Nutzlast, Stapelhöhe bzw. Innenladerbreite und das *längste* Stück – nicht die Summe der Längen |
| Montage | Reihenfolge Gründung → Stützen → Binder → Decken → Wände → Treppen, Kranzeit je Stück, Dauer in Schichten |
| Kosten | Herstellung je m³, Bewehrung je kg, Transport je Fahrt, Montage je Kranstunde, Ortbetonergänzung |

**Nicht geführt**: Bemessung der Fertigteile (Biegung, Querkraft, Kippen,
Vorspannung nach DIN EN 1992-1-1), Nachweis der Transportanker und der
Bewehrung im Anschlagbereich, Fugen und Verbindungen, Zwischenlagerung und
Stapelung, Toleranzen nach DIN 18203-1, Ladungssicherung nach VDI 2700.
Die zulässigen Lasten der Ankersysteme sind Herstellerangaben aus der
allgemeinen bauaufsichtlichen Zulassung.

## Visuelles Skripten

Das Register **Skript** ist ein Knotengraph, aus dem Geometrie und Bauteile
entstehen. Der Graph ist ein **Datenfluss**: Knoten rechnen, Verbindungen führen
Werte weiter, die Reihenfolge ergibt sich aus den Abhängigkeiten. Wird eine Zahl
am Anfang geändert, läuft alles dahinter neu.

| Regel | Bedeutung |
|---|---|
| Werte sind immer Listen | Eine einzelne Zahl ist eine Liste mit einem Element. Das erspart die Unterscheidung „ein Wert" / „viele Werte" an jedem Knoten |
| Listenabgleich | Drei Werte am einen und einer am anderen Eingang: es wird dreimal gerechnet und der einzelne wiederholt. Die **längste Liste** bestimmt die Zahl der Durchläufe, kürzere werden mit ihrem letzten Wert aufgefüllt |
| Sammeleingänge | Anschlüsse mit heller Füllung (Summe, laufende Summe, Punktraster, Kette, Teilliste) bekommen die Liste am Stück statt Wert für Wert |
| Keine Rückkopplung | Eine Verbindung, die einen Kreis schließen würde, wird **gar nicht erst zugelassen**; ein Kreis im geladenen Graphen wird gemeldet |
| Freie Eingänge | Was nicht verbunden ist, lässt sich in der Eigenschaftenleiste eintragen – für eine Konstante braucht es keinen eigenen Knoten |
| Vorschau, nicht Modell | Der Graph ändert nichts. Erst **Ins Modell übernehmen** legt Bauteile an; gleiche Punkte werden dabei zu einem Knoten zusammengefasst, damit ein Fachwerk zusammenhängt |

**Knoten**: Zahl mit Schieberegler, Zahlenliste, Reihe, Bereich, Punkt ·
Grundrechenarten, Formel, Kennwert, laufende Summe, Teilliste · Punktraster,
Verschieben, Drehen, Polarreihe, Linie, Kette, Punkt zerlegen · Stahlstab,
Betonstütze, Betonbalken, Wand · Ins Modell, Werte anzeigen.

**Formeln ohne `eval`**: Der Formelknoten hat einen eigenen Parser (rekursiver
Abstieg) für + − · / ^, Klammern, `sin cos tan asin acos atan sqrt abs min max
round floor ceil log exp` sowie `pi` und `e`. Winkel in Grad, Komma als
Dezimaltrennzeichen, Argumente mit Semikolon (`max(a; b)`) wie in der deutschen
Tabellenkalkulation. Das Vorzeichen bindet schwächer als das Hochzeichen:
`−2^2` ist −4. Der Text des Anwenders wird **niemals als Programm ausgeführt**.

**Vorlagen**: Stützenraster (Feldbreiten → laufende Summe → Achsen → Punktraster
→ Stützen), Fachwerkbinder (Gurte als Kette, Diagonalen aus zwei gegeneinander
versetzten Teillisten), Wandzug (geschlossener Umgang aus Eckpunkten), runde
Stützenstellung (Polarreihe).

**Bedienung**: Knoten ziehen verschiebt ihn, ein Tipp wählt ihn aus; von einem
Ausgang zu einem Eingang ziehen verbindet; ein Tipp auf eine Verbindung oder auf
einen belegten Eingang löst sie. Mausrad zoomt, Ziehen auf leerer Fläche
verschiebt den Ausschnitt. Alles ist mit dem Finger bedienbar.

**Nicht enthalten**: Datenbäume mit Verzweigungen (hier gibt es flache Listen),
Schleifen und Rückkopplungen über den Graphen, benutzereigene Knoten, Flächen-
und Volumenkörperverschneidung, Skripte in einer Programmiersprache. Was der
Graph erzeugt, sind Bauteile der Anwendung – Nachweise, Mengen und Kosten führen
die jeweiligen Register.

## Fassade

Das Register **Fassade** führt die Vorhangfassade als *parametrisches* Bauteil:
Aus Feldbreiten, Geschosshöhen und der Brüstungshöhe entsteht das ganze Raster
mit Pfosten, Riegeln und Feldern; wird ein Maß geändert, folgen Nachweise,
Mengen und Kosten mit.

| Schritt | Rechenweg |
|---|---|
| Raster | Feldbreiten und Geschosshöhen als Liste oder kurz (`6× 1,35`), Brüstungs- und Sturzriegel; Brüstungsfelder wahlweise als Paneel |
| Wind | w<sub>e</sub> = q<sub>p</sub> · c<sub>pe</sub> nach **DIN EN 1991-1-4** mit deutschem NA. q<sub>p</sub> vereinfacht nach Windzone, Geländeart und Höhe – **über 25 m wird gemeldet und nicht weitergerechnet**. Für Bauteile der Außenhaut c<sub>pe,1</sub> bis 1 m², c<sub>pe,10</sub> ab 10 m², dazwischen logarithmisch; maßgebend ist der Sog im Eckbereich, nicht der Druck in der Feldmitte |
| Glas | allseitig linienförmig gelagerte Rechteckplatte, **Kirchhoff mit Navier-Reihe** (gegen die Tafelwerte von Timoshenko auf ≤ 0,5 % geprüft). Linear gerechnet, also ohne die günstige Membranwirkung – das liegt auf der sicheren Seite |
| Widerstand | **DIN 18008-1**: R<sub>d</sub> = k<sub>mod</sub>·k<sub>c</sub>·f<sub>k</sub>/γ<sub>M</sub>, bei vorgespanntem Glas ohne k<sub>mod</sub>. Wirken Wind und Klimalast zusammen, bekommt **jede Einwirkung den k<sub>mod</sub> ihrer eigenen Dauer** und die Ausnutzungen werden summiert (DIN EN 16612) |
| Verbundglas | ohne Ansatz des Schubverbunds: t<sub>ef,w</sub> = ∛(Σt<sub>i</sub>³), t<sub>ef,σ,i</sub> = √(t<sub>ef,w</sub>³/t<sub>i</sub>) |
| Isolierglas | Die Kopplung über das Gaspolster wird **aus derselben Reihe hergeleitet**, mit der auch die Spannungen gerechnet werden – kein angepasster Zahlenwert nötig. Bei drei und mehr Scheiben wird das Gleichungssystem der Zwischenraumdrücke gelöst. Ausgegeben wird die gleichwertige Kennlänge a\*, damit sie gegen DIN 18008-1 Anhang A geprüft werden kann |
| Pfosten | Einfeldträger über die Geschosshöhe, Wind aus der halben Breite der Nachbarfelder; σ = M/W ≤ f<sub>o</sub>/γ<sub>M1</sub>, Durchbiegung L/200 ≤ 15 mm (über 3 m L/300 + 5 mm) |
| Riegel | Wind quer zur Fassade um die starke, Gewicht der Füllung in der Fassadenebene um die **schwache** Achse; beide Anteile werden addiert. In der Fassadenebene entscheidet meist nicht die Spannung, sondern der **Randverbund der aufstehenden Scheibe** – Richtwert L/500 ≤ 3 mm, als Eingabe |
| Wärmeschutz | U<sub>cw</sub> nach **DIN EN ISO 12631**: flächengewichtet über Verglasung, Paneele und Rahmen zuzüglich Ψ·l des Randverbunds |
| Bemessung | „Profil suchen" nimmt das kleinste ausreichende Profil der Serie, „Aufbau suchen" den leichtesten ausreichenden Glasaufbau. Geht es nicht auf, wird **gesagt, woran es liegt** – mit Profil, Kriterium und Zahlenwert |
| Mengen | Profile nach Länge und Masse, Verglasung, Paneele, Dichtungen, Anker, Gewicht je m², Auflagerkräfte an der Decke |
| Kosten | Material getrennt von Bearbeitung, Transport, Lagerung und Montage |

**Nicht geführt**: absturzsichernde Verglasung nach DIN 18008-4 (der Nachweis
führt über den Pendelschlagversuch und ist rechnerisch nicht zu ersetzen),
begehbare und Überkopfverglasung mit Resttragfähigkeit, Verankerung im Rohbau
nach DIN EN 1992-4, Beschläge und Öffnungsflügel, Brandschutz und Brandsperren,
Schallschutz, Einbruchhemmung nach DIN EN 1627, Tauwasser nach DIN 4108-3,
Erdbeben und Anprall, Montagezustände, Toleranzen nach DIN 18202 sowie die
Prüfungen nach DIN EN 13830 (Luftdurchlässigkeit, Schlagregendichtheit,
Windwiderstand). Die **Profilkennwerte sind Richtwerte einer Regelserie**,
damit gerechnet werden kann, bevor das System feststeht – maßgebend ist die
Systemunterlage des Herstellers. Ob der U-Wert genügt, entscheidet die
Gesamtbilanz nach **GEG** (Referenzgebäudeverfahren), nicht der Einzelwert.

## Baustellenlogistik

Das Register **Logistik** beantwortet die drei Fragen, die vor dem ersten Hub
geklärt sein müssen – trägt der Kran, ist Platz da, wie lange dauert es:

| Schritt | Rechenweg |
|---|---|
| Traglast | Traglastkurve des Herstellers als Wertepaare (Ausladung : Traglast), dazwischen linear. Erforderlich ist die Bauteilmasse zuzüglich Anschlagmittel mal Zuschlag; geprüft werden Ausladung, Ausnutzung und Hakenhöhe |
| Hübe | aus der **Fertigteilliste** übernehmbar – die Massen stimmen, die Lage ist ein Vorschlag im Raster und in der Tabelle zu berichtigen |
| Standort | Mittelpunkt des **kleinsten Kreises, der alle Hubpunkte umschließt** (Verfahren von Welzl). Er hält die größte nötige Ausladung so klein wie möglich – das ist das Ergebnis, keine Näherung |
| Sozialräume | Pausenraum mindestens 6 m² und 1 m² je gleichzeitig Anwesendem (**ASR A4.2**), Toiletten und Waschplätze nach der Beschäftigtenzahl (**ASR A4.1**); die Verhältniszahlen sind sichtbare Eingaben |
| Flächen | Lager, Container, Zufahrt, Misch- und Bewehrungsplatz, Entsorgung – maßstäblich im BE-Plan mit dem Arbeitsbereich des Krans |
| Bauzeit | Netzplan nach **DIN 69900**: Vorwärtsrechnung FAZ/FEZ, Rückwärtsrechnung SAZ/SEZ, Gesamtpuffer GP = SAZ − FAZ, freier Puffer, kritischer Weg. Kreise in den Beziehungen werden gemeldet |
| Kalender | Arbeitstage ohne Wochenenden, Kalenderwoche nach ISO 8601 |

**Nicht geführt**: Standsicherheit und Gründung des Krans, Fundamentlasten,
Windlasten im Betriebs- und Außerbetriebszustand, Montage und Abbau,
Sicherheits- und Gesundheitsschutzplan nach BaustellV, Verkehrszeichenplan,
Ver- und Entsorgung, Brandschutz auf der Baustelle. Der Bauzeitenplan kennt
nur die Beziehung Ende-Anfang mit Abstand; Anfang-Anfang- und
Ende-Ende-Beziehungen, Feiertage, Betriebsferien sowie Ressourcen- und
Kapazitätsplanung fehlen. Maßgebend bleiben Traglasttabelle und
Betriebsanleitung des Kranherstellers.

## Geländemodell

Das Register **Gelände** bildet aus Höhenpunkten ein digitales Geländemodell:

| Schritt | Rechenweg |
|---|---|
| Punkte | aus einer Punktliste (Nr, Rechts, Hoch, Höhe), als **Bodenpunkte aus der Punktwolke** (je Rasterzelle der tiefste Punkt) oder als Beispiel |
| Netz | **Delaunay** nach Bowyer und Watson: kein Punkt liegt im Umkreis eines fremden Dreiecks |
| Höhen | baryzentrisch im Dreieck – über einer Ebene exakt |
| Höhenlinien | marschierende Dreiecke, jede fünfte Linie als Zähllinie beschriftet |
| Kennwerte | Grundriss- und Geländefläche, mittlere (flächengewichtete) und größte Neigung |
| Aushub | Prisma je Dreieck, an der Nulllinie geteilt – gegen eine Ebene **genau**, keine Rasternäherung |
| Tiefbau | liefert die **Geländelinie je Querprofil**: quer zur Achse aus dem Netz abgegriffen, mit allen Knickpunkten |

**Nicht enthalten**: Bruchkanten (Böschungsoberkanten, Mauern, Gräben werden
nur über die Dichte der Punkte abgebildet), Löcher im Netz, Ausdünnung nach
Genauigkeitsvorgabe. Der Bodenfilter der Punktwolke ist der einfachste
(tiefster Punkt je Zelle) und versagt unter Bewuchs und an Bauwerken – für
eine Abrechnung ist eine geprüfte Bodenpunktwolke zu verwenden. Die
Genauigkeit des Modells ist die der Aufnahme (DIN 18710-1).

## Tiefbau

Das Register **Tiefbau** führt eine Trasse von der Achse bis zur Kostenschätzung:

| Schritt | Rechenweg |
|---|---|
| Achse | Geraden, Kreisbögen und **Klothoiden** (A² = R · L). Gerade und Bogen geschlossen, die Klothoide über die Integration von cos θ und sin θ nach Simpson. Geprüft: Mindestradius, Richtwert R/3 ≤ A ≤ R, Krümmungssprünge |
| Gradiente | Neigungsabschnitte mit parabolischer Ausrundung: L = H · Δs, T = L/2, Stich = Δs · L/8, Kuppe und Wanne aus dem Vorzeichen |
| Querprofil | Regelquerschnitt mit Fahrbahn, Querneigung, Bankett, Oberbau und Böschung 1:n bis zum Schnitt mit dem Gelände. Das **Planum** liegt um die Oberbaudicke tiefer; gerechnet wird gegen das Gelände **nach Abtrag des Oberbodens** |
| Massen | Mittelwertverfahren V = (A₁+A₂)/2 · e und Prismenformel V = e/6 · (A₁+4·A_m+A₂) mit dem an der halben Station gerechneten Mittelprofil |
| Ausgleich | Festmaß, Lockermaß (× Auflockerung) und verdichtetes Maß (× Verdichtung) je **Homogenbereich nach DIN 18300**; daraus Wiederverwendung, Überschuss, Fehlmenge |
| Kosten | Leistungsverzeichnis der Erdarbeiten: Oberboden, Lösen und Laden, Fördern, Einbauen und Verdichten, Abfahren, Entsorgen, Liefern, Oberbau |

**Nicht enthalten**: Kurvenaufweitung, Verwindung und Anrampung der Querneigung,
Mulden und Gräben, Sichtweiten, Entwässerung sowie ein aufgemessenes
Geländemodell – das Gelände wird je Station über Höhe und Querneigung
beschrieben. Verfahren und Profilabstand der Massenberechnung sind vertraglich
zu vereinbaren (REB-Verfahrensbeschreibungen, VOB/C DIN 18300); die Grenzwerte
für Radien und Neigungen richten sich nach RAL bzw. RASt.

## Geltungsbereich

Die Anwendung dient der **überschlägigen Vorbemessung**. Der Abschnitt
„Rechengrundlagen und Geltungsbereich" am Ende der Oberfläche führt die geführten
und die nicht geführten Nachweise einzeln auf. Die prüffähige Ausführungsstatik,
die Bemessung nach DIN EN 1992-1-1 und DIN EN 1993-1-1 sowie die Freigabe durch
den Tragwerksplaner werden dadurch nicht ersetzt.

/**
 * Bemaßung und Text als Zeichenobjekte.
 *
 * Bis hierher war die Skizze ein Eingabemodell: Achsen, aus denen
 * Bauteile werden. Mit Maßen und Text wird sie selbst zur Zeichnung –
 * Maßketten, Beschriftungen, Positionsnummern, Höhenkoten. Diese Objekte
 * gehören zum Projekt, stehen in der Projektdatei und gehen in den
 * DXF-Export mit.
 *
 *   Maß          ausgerichtet, waagerecht, senkrecht
 *   Maßkette     mehrere Maße auf einer Linie, mit Gesamtmaß
 *   Winkelmaß    Bogen zwischen zwei Schenkeln
 *   Koordinate   Rechts-/Hochwert oder Höhe an einem Punkt
 *   Text         freier Text mit Höhe und Drehung
 *   Hinweislinie Text mit Fahne auf einen Punkt
 *   Höhenkote    Dreieck mit Höhenangabe, wie im Bauplan
 *
 * DARSTELLUNG NACH DIN 406-11
 * ---------------------------
 * Die Maßlinie läuft parallel zum gemessenen Abstand, die
 * Maßhilfslinien stehen senkrecht darauf und ragen über die Maßlinie
 * hinaus. Als Begrenzung ist im Bauwesen der **Schrägstrich** üblich
 * (45° zur Maßlinie), im Maschinenbau der Pfeil – beides ist wählbar.
 * Die Maßzahl steht über der Maßlinie und wird so gedreht, dass sie von
 * unten oder von rechts zu lesen ist; sie wird nie auf den Kopf
 * gestellt.
 *
 * MASSE SIND KEINE RECHNUNG
 * -------------------------
 * Eine Maßzahl wird aus den Punkten gerechnet, die sie verbindet – sie
 * lässt sich nicht von Hand überschreiben. Ein Maß, das etwas anderes
 * sagt als die Zeichnung, ist der häufigste Fehler in einer
 * Bauzeichnung; deshalb gibt es ihn hier nicht. Ein Zusatz vor oder
 * hinter der Maßzahl (etwa „OK" oder „RF") ist möglich, die Zahl selbst
 * bleibt gerechnet.
 *
 * NICHT ENTHALTEN: Radien- und Durchmessermaße (das Modell kennt keine
 * Bögen), Toleranzangaben, Passmaße, Bezugszeichen nach DIN EN ISO 5459,
 * Oberflächenangaben, mehrzeiliger Absatztext mit Umbruch, Schraffuren.
 */

/** Vorgaben der Beschriftung, alle in der Oberfläche überschreibbar. */
const ANNO_VORGABEN = {
  texthoehe: 0.25,            // m – bei 1:50 sind das 5 mm auf dem Blatt
  hilfslinieUeberstand: 0.12, // m, über die Maßlinie hinaus
  hilfslinieAbstand: 0.06,    // m, Lücke zwischen Messpunkt und Hilfslinie
  textAbstand: 0.08,          // m, Maßzahl über der Maßlinie
  begrenzer: "schraeg",       // "schraeg" (Bauwesen) oder "pfeil"
  begrenzerLaenge: 0.16,      // m
  nachkomma: 2,
  einheit: "m",               // m, cm, mm – die Maßzahl wird umgerechnet
  einheitZeigen: false,
  winkelRadius: 1.2,          // m, Halbmesser des Winkelbogens
  winkelNachkomma: 1,
};

/** Umrechnung der Maßzahl in die gewählte Einheit. */
const ANNO_EINHEITEN = { m: 1, cm: 100, mm: 1000 };

/** Maßzahl als Text, mit Dezimalkomma. */
function annoMasstext(wertInMetern, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const faktor = ANNO_EINHEITEN[v.einheit] || 1;
  const zahl = (wertInMetern * faktor).toFixed(Math.max(0, v.nachkomma)).replace(".", ",");
  return v.einheitZeigen ? `${zahl} ${v.einheit}` : zahl;
}

/** Winkel in Grad als Text. */
function annoWinkeltext(grad, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  return `${Number(grad).toFixed(Math.max(0, v.winkelNachkomma)).replace(".", ",")}°`;
}

/* -------------------------------------------------------- Hilfsmittel */

const annoLaenge = (a, b) => Math.hypot(b.u - a.u, b.v - a.v);
const annoWinkel = (a, b) => (Math.atan2(b.v - a.v, b.u - a.u) * 180) / Math.PI;

/** Einheitsvektor von a nach b; bei null Länge die u-Richtung. */
function annoRichtung(a, b) {
  const du = b.u - a.u, dv = b.v - a.v;
  const l = Math.hypot(du, dv);
  if (l < 1e-9) return { u: 1, v: 0 };
  return { u: du / l, v: dv / l };
}

const annoSenkrecht = (d) => ({ u: -d.v, v: d.u });
const annoPlus = (p, d, s) => ({ u: p.u + d.u * s, v: p.v + d.v * s });

/**
 * Die Maßzahl soll von unten oder von rechts zu lesen sein.
 *
 * Ein Text, der auf dem Kopf steht, ist in keiner Zeichnung zulässig;
 * deshalb wird er um 180° gedreht, sobald er in den unlesbaren
 * Winkelbereich fällt. Das entspricht der üblichen Leserichtung nach
 * DIN 406-11.
 */
function annoLesbarerWinkel(grad) {
  // erst auf (−180°, 180°] bringen, dann in den lesbaren Bereich klappen
  let w = grad % 360;
  if (w > 180) w -= 360;
  if (w <= -180) w += 360;
  if (w > 90 + 1e-9) w -= 180;
  // genau −90° wird zu +90°: senkrechte Maßzahlen liest man von rechts,
  // also von unten nach oben – nicht umgekehrt
  else if (w <= -90 + 1e-9) w += 180;
  return w;
}

/**
 * Begrenzung an einem Ende der Maßlinie.
 *
 * Der Schrägstrich liegt 45° zur Maßlinie und wird mittig über den
 * Endpunkt gelegt; der Pfeil ist ein Dreieck, das auf den Endpunkt
 * zeigt.
 */
function annoBegrenzer(punkt, richtung, vorgaben, nachInnen) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const l = v.begrenzerLaenge;
  if (v.begrenzer === "pfeil") {
    const d = { u: richtung.u * nachInnen, v: richtung.v * nachInnen };
    const n = annoSenkrecht(d);
    const fuss = annoPlus(punkt, d, l);
    return { art: "pfeil", punkte: [punkt, annoPlus(fuss, n, l * 0.18),
      annoPlus(fuss, n, -l * 0.18)] };
  }
  // Schrägstrich: 45° zur Maßlinie, über den Punkt hinweg
  const w = (annoWinkel({ u: 0, v: 0 }, richtung) + 45) * Math.PI / 180;
  const d = { u: Math.cos(w), v: Math.sin(w) };
  return { art: "strich", a: annoPlus(punkt, d, -l / 2), b: annoPlus(punkt, d, l / 2) };
}

/* ------------------------------------------------------------ Längenmaß */

/**
 * Geometrie eines Längenmaßes.
 *
 * @param {Object} bem - { art:"mass", unterart:"ausgerichtet"|"waagerecht"|"senkrecht",
 *                         p1, p2, lage, zusatzVor, zusatzNach }
 *        `lage` ist der Punkt, durch den die Maßlinie läuft – so wird
 *        die Lage der Maßlinie gezeigt und nicht eingetippt.
 * @returns {{linien, begrenzer, texte, wert}}
 */
function massGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const p1 = bem.p1, p2 = bem.p2, lage = bem.lage || bem.p2;
  const unterart = bem.unterart || "ausgerichtet";

  let d, wert, m1, m2;
  if (unterart === "waagerecht") {
    d = { u: 1, v: 0 };
    wert = Math.abs(p2.u - p1.u);
    m1 = { u: p1.u, v: lage.v };
    m2 = { u: p2.u, v: lage.v };
  } else if (unterart === "senkrecht") {
    d = { u: 0, v: 1 };
    wert = Math.abs(p2.v - p1.v);
    m1 = { u: lage.u, v: p1.v };
    m2 = { u: lage.u, v: p2.v };
  } else {
    d = annoRichtung(p1, p2);
    const n = annoSenkrecht(d);
    const abstand = (lage.u - p1.u) * n.u + (lage.v - p1.v) * n.v;
    wert = annoLaenge(p1, p2);
    m1 = annoPlus(p1, n, abstand);
    m2 = annoPlus(p2, n, abstand);
  }

  const linien = [{ a: m1, b: m2, art: "masslinie" }];
  // Maßhilfslinien vom Messpunkt bis über die Maßlinie hinaus
  [[p1, m1], [p2, m2]].forEach(([p, m]) => {
    const r = annoRichtung(p, m);
    const l = annoLaenge(p, m);
    if (l < 1e-9) return;
    linien.push({ a: annoPlus(p, r, Math.min(v.hilfslinieAbstand, l)),
      b: annoPlus(m, r, v.hilfslinieUeberstand), art: "hilfslinie" });
  });

  const dm = annoRichtung(m1, m2);
  const begrenzer = [annoBegrenzer(m1, dm, v, 1), annoBegrenzer(m2, dm, v, -1)];

  const mitte = { u: (m1.u + m2.u) / 2, v: (m1.v + m2.v) / 2 };
  const n = annoSenkrecht(dm);
  const text = `${bem.zusatzVor || ""}${annoMasstext(wert, v)}${bem.zusatzNach || ""}`;
  const roh = annoWinkel(m1, m2);
  const lesbar = annoLesbarerWinkel(roh);
  // Der Textabstand folgt der Leserichtung, damit die Zahl immer über
  // der Maßlinie steht und nicht darunter
  const seite = Math.abs(lesbar - roh) > 1 ? -1 : 1;
  const texte = [{
    p: annoPlus(mitte, n, (v.textAbstand + v.texthoehe / 2) * seite),
    text, winkel: lesbar, hoehe: v.texthoehe, anker: "mitte",
  }];
  return { linien, begrenzer, texte, wert, m1, m2 };
}

/* ------------------------------------------------------------ Maßkette */

/**
 * Geometrie einer Maßkette.
 *
 * Mehrere Maße auf einer Linie – im Bauwesen der Regelfall. Die Punkte
 * werden in Richtung der Kette sortiert, damit sich die Maße nicht
 * überschlagen, wenn man sie in beliebiger Reihenfolge angeklickt hat.
 * Auf Wunsch kommt das Gesamtmaß als zweite Maßlinie darunter.
 *
 * @param {Object} bem - { art:"kette", punkte:[…], lage, unterart, gesamt }
 */
function ketteGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const punkte = (bem.punkte || []).slice();
  if (punkte.length < 2) return { linien: [], begrenzer: [], texte: [], masse: [] };
  const unterart = bem.unterart || "ausgerichtet";
  const lage = bem.lage || punkte[punkte.length - 1];

  // Richtung der Kette: vom ersten zum letzten Punkt
  let d;
  if (unterart === "waagerecht") d = { u: 1, v: 0 };
  else if (unterart === "senkrecht") d = { u: 0, v: 1 };
  else d = annoRichtung(punkte[0], punkte[punkte.length - 1]);

  const lang = (p) => p.u * d.u + p.v * d.v;
  const sortiert = punkte.slice().sort((a, b) => lang(a) - lang(b));

  const linien = [], begrenzer = [], texte = [], masse = [];
  let gesamtWert = 0;
  for (let i = 0; i < sortiert.length - 1; i++) {
    const teil = massGeometrie({ art: "mass", unterart, p1: sortiert[i],
      p2: sortiert[i + 1], lage }, v);
    // Die Maßlinie der Kette ist durchgehend – sie wird nur einmal gezogen
    teil.linien.forEach((l) => { if (l.art !== "masslinie") linien.push(l); });
    teil.begrenzer.forEach((b) => begrenzer.push(b));
    teil.texte.forEach((t) => texte.push(t));
    masse.push(teil.wert);
    gesamtWert += teil.wert;
  }
  // durchgehende Maßlinie von erstem bis letztem Punkt
  const erste = massGeometrie({ art: "mass", unterart, p1: sortiert[0],
    p2: sortiert[sortiert.length - 1], lage }, v);
  linien.unshift({ a: erste.m1, b: erste.m2, art: "masslinie" });

  if (bem.gesamt) {
    // Das Gesamtmaß läuft eine Maßlinienstufe weiter außen
    const n = annoSenkrecht(annoRichtung(erste.m1, erste.m2));
    const stufe = v.texthoehe * 2.6;
    const seite = (lage.u - sortiert[0].u) * n.u + (lage.v - sortiert[0].v) * n.v >= 0 ? 1 : -1;
    const lage2 = annoPlus(lage, n, stufe * seite);
    const g = massGeometrie({ art: "mass", unterart, p1: sortiert[0],
      p2: sortiert[sortiert.length - 1], lage: lage2 }, v);
    g.linien.forEach((l) => linien.push(l));
    g.begrenzer.forEach((b) => begrenzer.push(b));
    g.texte.forEach((t) => texte.push(t));
  }
  return { linien, begrenzer, texte, masse, wert: gesamtWert };
}

/* ---------------------------------------------------------- Winkelmaß */

/**
 * Geometrie eines Winkelmaßes.
 *
 * Gemessen wird der Winkel am Scheitel zwischen den Richtungen zu den
 * beiden Schenkelpunkten. Gezeichnet wird der Bogen mit dem Halbmesser,
 * den der Lagepunkt vorgibt – so wie man ihn hinzieht.
 *
 * @param {Object} bem - { art:"winkel", scheitel, p1, p2, lage }
 */
function winkelGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const s = bem.scheitel;
  const w1 = annoWinkel(s, bem.p1);
  const w2 = annoWinkel(s, bem.p2);
  let delta = w2 - w1;
  while (delta <= -180) delta += 360;
  while (delta > 180) delta -= 360;
  const r = bem.lage ? Math.max(0.05, annoLaenge(s, bem.lage)) : v.winkelRadius;

  // Bogen als Polylinie, etwa alle 4 Grad ein Punkt
  const schritte = Math.max(2, Math.ceil(Math.abs(delta) / 4));
  const bogen = [];
  for (let i = 0; i <= schritte; i++) {
    const w = ((w1 + (delta * i) / schritte) * Math.PI) / 180;
    bogen.push({ u: s.u + r * Math.cos(w), v: s.v + r * Math.sin(w) });
  }
  const linien = [];
  for (let i = 0; i < bogen.length - 1; i++) {
    linien.push({ a: bogen[i], b: bogen[i + 1], art: "masslinie" });
  }
  // Schenkel als Maßhilfslinien bis etwas über den Bogen hinaus
  [bem.p1, bem.p2].forEach((p) => {
    const d = annoRichtung(s, p);
    linien.push({ a: annoPlus(s, d, v.hilfslinieAbstand),
      b: annoPlus(s, d, r + v.hilfslinieUeberstand), art: "hilfslinie" });
  });

  const begrenzer = [
    annoBegrenzer(bogen[0], annoSenkrecht(annoRichtung(s, bogen[0])), v, delta >= 0 ? 1 : -1),
    annoBegrenzer(bogen[bogen.length - 1],
      annoSenkrecht(annoRichtung(s, bogen[bogen.length - 1])), v, delta >= 0 ? -1 : 1),
  ];

  const wMitte = ((w1 + delta / 2) * Math.PI) / 180;
  const texte = [{
    p: { u: s.u + (r + v.textAbstand + v.texthoehe / 2) * Math.cos(wMitte),
      v: s.v + (r + v.textAbstand + v.texthoehe / 2) * Math.sin(wMitte) },
    text: annoWinkeltext(Math.abs(delta), v), winkel: 0, hoehe: v.texthoehe, anker: "mitte",
  }];
  return { linien, begrenzer, texte, wert: Math.abs(delta) };
}

/* -------------------------------------------- Koordinate und Höhenkote */

/**
 * Koordinatenmaß: Rechtswert, Hochwert oder Höhe an einem Punkt.
 *
 * Die Fahne geht vom Punkt zur Lage und endet waagerecht; darüber steht
 * der Wert. So steht es im Lageplan und im Grundriss.
 *
 * @param {Object} bem - { art:"koordinate", p, lage, achse:"u"|"v"|"h", bezug }
 */
function koordinateGeometrie(bem, vorgaben, hoehe) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const p = bem.p, lage = bem.lage || { u: p.u + 1, v: p.v + 1 };
  const fahne = v.texthoehe * 2.4;
  const nachRechts = lage.u >= p.u;
  const knie = { u: lage.u, v: lage.v };
  const ende = { u: knie.u + (nachRechts ? fahne : -fahne), v: knie.v };
  const wert = bem.achse === "u" ? p.u : bem.achse === "v" ? p.v : (hoehe || 0);
  const zusatz = bem.achse === "h" ? (bem.bezug || "") : "";
  return {
    linien: [{ a: p, b: knie, art: "hilfslinie" }, { a: knie, b: ende, art: "masslinie" }],
    begrenzer: [annoBegrenzer(p, annoRichtung(p, knie), v, 1)],
    texte: [{ p: { u: (knie.u + ende.u) / 2, v: ende.v + v.textAbstand + v.texthoehe / 2 },
      text: `${zusatz}${annoMasstext(wert, v)}`, winkel: 0, hoehe: v.texthoehe,
      anker: "mitte" }],
    wert,
  };
}

/**
 * Höhenkote: das Dreieck mit der Höhenangabe, wie es im Schnitt steht.
 *
 * Das Dreieck zeigt auf die Höhenlage, die Zahl steht daneben.
 *
 * Die Höhenangabe steht nach DIN 1356-1 **immer in Metern mit drei
 * Nachkommastellen**, mit Vorzeichen gegenüber ±0,000 – unabhängig
 * davon, in welcher Einheit die Längenmaße geschrieben werden. Eine
 * Höhenkote in Zentimetern gibt es auf keiner Bauzeichnung; sie dem
 * Einheitenschalter zu unterwerfen wäre falsch.
 */
function hoehenkoteGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const p = bem.p;
  const s = v.texthoehe * 1.4;
  const nachRechts = !bem.linksherum;
  const dreieck = [p, { u: p.u - s / 2, v: p.v + s }, { u: p.u + s / 2, v: p.v + s }];
  const strich = { a: { u: p.u - s, v: p.v + s }, b: { u: p.u + s * (nachRechts ? 2.6 : 1), v: p.v + s } };
  const wert = bem.hoehe === undefined ? p.v : bem.hoehe;
  // Meter, drei Nachkommastellen – ohne Rücksicht auf die Maßeinheit
  const koteVorgabe = Object.assign({}, v, { einheit: "m", nachkomma: 3,
    einheitZeigen: false });
  const zahl = (wert >= 0 ? "+" : "−") + annoMasstext(Math.abs(wert), koteVorgabe);
  return {
    linien: [strich,
      { a: dreieck[0], b: dreieck[1], art: "masslinie" },
      { a: dreieck[1], b: dreieck[2], art: "masslinie" },
      { a: dreieck[2], b: dreieck[0], art: "masslinie" }],
    begrenzer: [],
    texte: [{ p: { u: strich.b.u + v.textAbstand, v: strich.b.v + v.textAbstand },
      text: `${bem.bezug ? `${bem.bezug} ` : ""}${Math.abs(wert) < 5e-4 ? "±0,000" : zahl}`,
      winkel: 0, hoehe: v.texthoehe, anker: "links" }],
    wert,
  };
}

/* ------------------------------------------------- Text und Hinweislinie */

/** Freier Text. */
function textGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  return {
    linien: [], begrenzer: [],
    texte: [{ p: bem.p, text: bem.text || "", winkel: bem.drehung || 0,
      hoehe: bem.hoehe || v.texthoehe, anker: bem.anker || "links" }],
  };
}

/**
 * Hinweislinie: Fahne vom Bauteil zum Text.
 *
 * Die Linie geht vom Bezugspunkt zum Knick und von dort waagerecht
 * unter den Text – so steht sie in jeder Bauzeichnung.
 */
function hinweisGeometrie(bem, vorgaben) {
  const v = Object.assign({}, ANNO_VORGABEN, vorgaben || {});
  const p = bem.p, knie = bem.lage || { u: p.u + 1, v: p.v + 1 };
  const hoehe = bem.hoehe || v.texthoehe;
  const breite = Math.max(1, String(bem.text || "").length) * hoehe * 0.62;
  const nachRechts = knie.u >= p.u;
  const ende = { u: knie.u + (nachRechts ? breite : -breite), v: knie.v };
  return {
    linien: [{ a: p, b: knie, art: "masslinie" }, { a: knie, b: ende, art: "masslinie" }],
    begrenzer: [annoBegrenzer(p, annoRichtung(p, knie), v, 1)],
    texte: [{ p: { u: knie.u + (nachRechts ? v.textAbstand : -v.textAbstand),
      v: knie.v + v.textAbstand + hoehe / 2 },
    text: bem.text || "", winkel: 0, hoehe, anker: nachRechts ? "links" : "rechts" }],
  };
}

/* ------------------------------------------------------- Sammelzugang */

/** Arten der Beschriftung mit ihren Pflichtangaben. */
const ANNO_ARTEN = {
  mass: { name: "Maß", punkte: 2, lage: true },
  kette: { name: "Maßkette", punkte: -1, lage: true },
  winkel: { name: "Winkelmaß", punkte: 3, lage: true },
  koordinate: { name: "Koordinatenmaß", punkte: 1, lage: true },
  hoehenkote: { name: "Höhenkote", punkte: 1, lage: false },
  text: { name: "Text", punkte: 1, lage: false },
  hinweis: { name: "Hinweislinie", punkte: 1, lage: true },
};

/**
 * Geometrie einer beliebigen Beschriftung.
 *
 * @param {Object} bem - das Objekt mit `art`
 * @param {Object} vorgaben
 * @param {number} hoehe - Höhenlage der Arbeitsebene, für Höhenkoten
 */
function annoGeometrie(bem, vorgaben, hoehe) {
  if (!bem || !bem.art) return { linien: [], begrenzer: [], texte: [] };
  if (bem.art === "mass") return massGeometrie(bem, vorgaben);
  if (bem.art === "kette") return ketteGeometrie(bem, vorgaben);
  if (bem.art === "winkel") return winkelGeometrie(bem, vorgaben);
  if (bem.art === "koordinate") return koordinateGeometrie(bem, vorgaben, hoehe);
  if (bem.art === "hoehenkote") return hoehenkoteGeometrie(bem, vorgaben);
  if (bem.art === "text") return textGeometrie(bem, vorgaben);
  if (bem.art === "hinweis") return hinweisGeometrie(bem, vorgaben);
  return { linien: [], begrenzer: [], texte: [] };
}

/** Alle Punkte einer Beschriftung – für Auswahl, Griffe und Grenzen. */
function annoPunkte(bem) {
  if (!bem) return [];
  if (bem.art === "kette") return (bem.punkte || []).concat(bem.lage ? [bem.lage] : []);
  const p = [];
  ["p", "p1", "p2", "scheitel", "lage"].forEach((k) => { if (bem[k]) p.push(bem[k]); });
  return p;
}

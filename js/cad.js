/**
 * CAD-Kern: Objektfang, Spuren, Koordinateneingabe, Befehle und
 * Änderungsbefehle – die Bedienung, die man aus AutoCAD kennt.
 *
 * Was ein Zeichenprogramm vom Anklicken unterscheidet, sind drei Dinge:
 * man trifft genau (Objektfang), man kann jede Länge und jeden Winkel
 * eintippen statt zu zielen (Koordinateneingabe), und man ändert
 * Vorhandenes, statt es neu zu zeichnen (Änderungsbefehle). Diese Datei
 * enthält diese drei Dinge als reine Rechnung, ohne Oberfläche.
 *
 *   Ebene          Abbildung der Arbeitsebene auf zwei Koordinaten
 *   Objektfang     Endpunkt, Mitte, Schnittpunkt, Zentrum, Lot,
 *                  Nächster, Raster – mit Rangfolge und Marke
 *   Spuren         Ortho (0/90°) und Polarspur in frei wählbarem Schritt
 *   Eingabe        12,5 · @3,4 · @5<45 · 5<45 · 5 – wie in der Befehls-
 *                  zeile von AutoCAD, mit Dezimalkomma
 *   Auswahl        Anklicken, Fenster (ganz innen), Kreuzen (berührt)
 *   Ändern         Verschieben, Kopieren, Drehen, Spiegeln, Versetzen,
 *                  Stutzen, Dehnen, Ecke, Reihe, Löschen
 *   Befehle        deutsche Namen mit den gewohnten Kürzeln
 *
 * ARBEITSEBENE
 * ------------
 * Die Anwendung zeichnet auf einer Arbeitsebene, wie AutoCAD auf dem
 * BKS. „XY" heißt: x und y werden gezeichnet, z ist fest. „XZ": x und z
 * werden gezeichnet (der Grundriss), y ist die Höhe. „ZY": z und y.
 * Alle Rechnungen hier laufen in den zwei Koordinaten der Ebene (u, v)
 * und werden am Ende zurückgerechnet – das hält die Geometrie einfach
 * und von der Ebene unabhängig.
 *
 * WINKELZÄHLUNG
 * -------------
 * Winkel werden wie in AutoCAD gezählt: 0° nach rechts (+u), gegen den
 * Uhrzeigersinn steigend. 90° ist oben (+v).
 *
 * NICHT ENTHALTEN: Bögen, Kreise und Splines als Zeichenobjekte – das
 * Modell dieser Anwendung kennt nur gerade Bauteile, deshalb rundet
 * „Ecke" auf den Schnittpunkt ab (Halbmesser null) und erzeugt keinen
 * Bogen. Ebenso fehlen Schraffuren, Blöcke, externe Referenzen,
 * Layoutbereiche und das Zeichnen im Papierbereich.
 */

/** Rechengenauigkeit in Metern – darunter gelten Punkte als gleich. */
const CAD_EPS = 1e-9;

/* ------------------------------------------------------------- Ebene */

/**
 * Abbildung der Arbeitsebene: welche Achse ist u, welche v, welche fest.
 */
function cadEbene(achse) {
  if (achse === "XZ") return { u: "x", v: "z", fix: "y", name: "Grundriss X–Z" };
  if (achse === "ZY") return { u: "z", v: "y", fix: "x", name: "Ansicht Z–Y" };
  return { u: "x", v: "y", fix: "z", name: "Ansicht X–Y" };
}

/** Punkt im Raum auf die zwei Koordinaten der Ebene abbilden. */
function cad2d(p, ebene) {
  return { u: p[ebene.u] || 0, v: p[ebene.v] || 0 };
}

/** Zwei Koordinaten der Ebene zurück in den Raum. */
function cad3d(q, ebene, offset) {
  const p = { x: 0, y: 0, z: 0 };
  p[ebene.u] = q.u;
  p[ebene.v] = q.v;
  p[ebene.fix] = offset || 0;
  return p;
}

const cadAbstand = (a, b) => Math.hypot(b.u - a.u, b.v - a.v);
const cadWinkel = (a, b) => (Math.atan2(b.v - a.v, b.u - a.u) * 180) / Math.PI;
const cadRad = (grad) => (grad * Math.PI) / 180;

/** Winkel auf 0 … 360 bringen. */
function cadWinkelNormal(grad) {
  let w = grad % 360;
  if (w < 0) w += 360;
  return w;
}

/* ------------------------------------------------- Geometrie-Grundlagen */

/**
 * Lotfußpunkt von p auf die Strecke a–b.
 *
 * `t` sagt, wo der Fußpunkt liegt: 0 am Anfang, 1 am Ende, dazwischen
 * auf der Strecke, außerhalb auf ihrer Verlängerung.
 */
function cadLotfuss(p, a, b) {
  const dx = b.u - a.u, dy = b.v - a.v;
  const l2 = dx * dx + dy * dy;
  if (l2 < CAD_EPS) return { u: a.u, v: a.v, t: 0 };
  const t = ((p.u - a.u) * dx + (p.v - a.v) * dy) / l2;
  return { u: a.u + t * dx, v: a.v + t * dy, t };
}

/**
 * Schnittpunkt zweier Geraden durch a1–a2 und b1–b2.
 *
 * Zurück kommen auch die Parameter t und s: liegen beide zwischen 0 und
 * 1, schneiden sich die Strecken wirklich; sonst erst ihre
 * Verlängerungen. Das braucht man für Stutzen und Dehnen.
 */
function cadSchnitt(a1, a2, b1, b2) {
  const r = { u: a2.u - a1.u, v: a2.v - a1.v };
  const s = { u: b2.u - b1.u, v: b2.v - b1.v };
  const nenner = r.u * s.v - r.v * s.u;
  if (Math.abs(nenner) < 1e-12) return null;           // parallel
  const t = ((b1.u - a1.u) * s.v - (b1.v - a1.v) * s.u) / nenner;
  const q = ((b1.u - a1.u) * r.v - (b1.v - a1.v) * r.u) / nenner;
  return { u: a1.u + t * r.u, v: a1.v + t * r.v, t, s: q };
}

/** Abstand eines Punktes von der Strecke a–b (nicht von der Geraden). */
function cadAbstandStrecke(p, a, b) {
  const f = cadLotfuss(p, a, b);
  const t = Math.max(0, Math.min(1, f.t));
  return Math.hypot(p.u - (a.u + t * (b.u - a.u)), p.v - (a.v + t * (b.v - a.v)));
}

/* ----------------------------------------------------------- Objektfang */

/**
 * Fangarten mit Rangfolge und Marke.
 *
 * Die Rangfolge entscheidet, welcher Fang gewinnt, wenn mehrere im
 * Umkreis liegen: ein Endpunkt ist wichtiger als ein Lot, ein Lot
 * wichtiger als „Nächster". Die Marken folgen der gewohnten Form –
 * Quadrat für den Endpunkt, Dreieck für die Mitte, Kreuz für den
 * Schnittpunkt, Kreis für das Zentrum.
 */
const CAD_FANGARTEN = {
  endpunkt: { name: "Endpunkt", kurz: "END", rang: 10, marke: "quadrat" },
  mitte: { name: "Mittelpunkt", kurz: "MIT", rang: 9, marke: "dreieck" },
  schnitt: { name: "Schnittpunkt", kurz: "SCHN", rang: 8, marke: "kreuz" },
  zentrum: { name: "Zentrum", kurz: "ZEN", rang: 7, marke: "kreis" },
  lot: { name: "Lot", kurz: "LOT", rang: 6, marke: "lot" },
  teilung: { name: "Viertelpunkt", kurz: "VIER", rang: 5, marke: "raute" },
  naechster: { name: "Nächster", kurz: "NÄCH", rang: 2, marke: "sanduhr" },
  // Das Raster ist kein Objektfang: es zieht den Zeiger immer auf die
  // nächste Rasterstelle, nicht nur im Umkreis. Deshalb der kleinste
  // Rang – jeder wirkliche Objektfang geht vor.
  raster: { name: "Raster", kurz: "RAST", rang: 1, marke: "keine" },
};

/** Standardmäßig eingeschaltete Fangarten. */
const CAD_FANG_STANDARD = {
  endpunkt: true, mitte: true, schnitt: true, zentrum: true,
  lot: true, teilung: false, raster: true, naechster: false,
};

/**
 * Den besten Fangpunkt in der Nähe des Zeigers suchen.
 *
 * @param {Object} ziel - Zeigerpunkt in Ebenenkoordinaten
 * @param {Array} kanten - [{ id, quelle, a:{u,v}, b:{u,v} }]
 * @param {Array} punkte - [{ id, quelle, u, v }] eigenständige Punkte
 * @param {Object} opt - { radius, arten, raster, basis }
 * @returns {Object|null} { u, v, art, name, quelle, id }
 *
 * `basis` ist der zuletzt gesetzte Punkt; nur mit ihm ist ein Lot
 * überhaupt bestimmbar.
 */
function cadFang(ziel, kanten, punkte, opt) {
  const o = opt || {};
  const radius = o.radius === undefined ? 0.35 : o.radius;
  const arten = Object.assign({}, CAD_FANG_STANDARD, o.arten || {});
  const treffer = [];
  const nimm = (u, v, art, id, quelle) => {
    const d = Math.hypot(u - ziel.u, v - ziel.v);
    if (d > radius) return;
    treffer.push({ u, v, art, name: CAD_FANGARTEN[art].name,
      kurz: CAD_FANGARTEN[art].kurz, marke: CAD_FANGARTEN[art].marke,
      rang: CAD_FANGARTEN[art].rang, d, id, quelle });
  };

  (punkte || []).forEach((p) => {
    if (arten.endpunkt) nimm(p.u, p.v, "endpunkt", p.id, p.quelle);
  });

  (kanten || []).forEach((k) => {
    if (arten.endpunkt) {
      nimm(k.a.u, k.a.v, "endpunkt", k.id, k.quelle);
      nimm(k.b.u, k.b.v, "endpunkt", k.id, k.quelle);
    }
    if (arten.mitte) {
      nimm((k.a.u + k.b.u) / 2, (k.a.v + k.b.v) / 2, "mitte", k.id, k.quelle);
    }
    if (arten.teilung) {
      [0.25, 0.75].forEach((t) => {
        nimm(k.a.u + t * (k.b.u - k.a.u), k.a.v + t * (k.b.v - k.a.v),
          "teilung", k.id, k.quelle);
      });
    }
    if (arten.lot && o.basis) {
      const f = cadLotfuss(o.basis, k.a, k.b);
      if (f.t >= -1e-9 && f.t <= 1 + 1e-9) nimm(f.u, f.v, "lot", k.id, k.quelle);
    }
    if (arten.naechster) {
      const f = cadLotfuss(ziel, k.a, k.b);
      const t = Math.max(0, Math.min(1, f.t));
      nimm(k.a.u + t * (k.b.u - k.a.u), k.a.v + t * (k.b.v - k.a.v),
        "naechster", k.id, k.quelle);
    }
  });

  // Schnittpunkte: nur Paare, die beide in der Nähe liegen
  if (arten.schnitt && kanten) {
    const nah = kanten.filter((k) => cadAbstandStrecke(ziel, k.a, k.b) < radius * 3);
    for (let i = 0; i < nah.length; i++) {
      for (let j = i + 1; j < nah.length; j++) {
        const s = cadSchnitt(nah[i].a, nah[i].b, nah[j].a, nah[j].b);
        if (!s) continue;
        if (s.t < -1e-9 || s.t > 1 + 1e-9 || s.s < -1e-9 || s.s > 1 + 1e-9) continue;
        nimm(s.u, s.v, "schnitt", nah[i].id, nah[i].quelle);
      }
    }
  }

  if (arten.zentrum) {
    (o.kreise || []).forEach((c) => nimm(c.u, c.v, "zentrum", c.id, c.quelle));
  }

  /* Rasterfang: nicht auf den Umkreis begrenzt. In AutoCAD rastet der
     Zeiger bei eingeschaltetem Fang immer ein, egal wie weit die
     nächste Rasterstelle entfernt ist; der Objektfang geht vor. */
  if (arten.raster && o.raster > 0) {
    const r = o.raster;
    const ru = Math.round(ziel.u / r) * r, rv = Math.round(ziel.v / r) * r;
    treffer.push({ u: ru, v: rv, art: "raster", name: CAD_FANGARTEN.raster.name,
      kurz: CAD_FANGARTEN.raster.kurz, marke: CAD_FANGARTEN.raster.marke,
      rang: CAD_FANGARTEN.raster.rang, d: Math.hypot(ru - ziel.u, rv - ziel.v) });
  }

  if (!treffer.length) return null;
  // erst nach Rangfolge, bei gleichem Rang nach Abstand
  treffer.sort((a, b) => (b.rang - a.rang) || (a.d - b.d));
  return treffer[0];
}

/* -------------------------------------------------------------- Spuren */

/**
 * Punkt auf eine Spur zwingen.
 *
 * Ortho lässt nur 0° und 90° zu, die Polarspur jeden Vielfachen des
 * eingestellten Schritts. Zurück kommt der gezwungene Punkt und der
 * Winkel, damit die Oberfläche die Spurlinie zeichnen kann.
 *
 * @param {Object} basis - Ausgangspunkt
 * @param {Object} ziel - freier Zeigerpunkt
 * @param {Object} opt - { ortho, polar, schritt }
 */
function cadSpur(basis, ziel, opt) {
  const o = opt || {};
  if (!basis || (!o.ortho && !o.polar)) return { u: ziel.u, v: ziel.v, spur: null };
  const schritt = o.ortho ? 90 : (o.schritt > 0 ? o.schritt : 45);
  const laenge = cadAbstand(basis, ziel);
  if (laenge < CAD_EPS) return { u: ziel.u, v: ziel.v, spur: null };
  const roh = cadWinkel(basis, ziel);
  const gerastert = Math.round(roh / schritt) * schritt;
  // Auf die Spur wird die Projektion gelegt, nicht der volle Abstand –
  // so bleibt der Punkt unter dem Zeiger, wie man es erwartet
  const w = cadRad(gerastert);
  const proj = (ziel.u - basis.u) * Math.cos(w) + (ziel.v - basis.v) * Math.sin(w);
  const l = Math.abs(proj) < CAD_EPS ? 0 : proj;
  return {
    u: basis.u + l * Math.cos(w),
    v: basis.v + l * Math.sin(w),
    spur: { winkel: cadWinkelNormal(gerastert), laenge: Math.abs(l),
      art: o.ortho ? "Ortho" : "Polar" },
  };
}

/* ------------------------------------------------- Koordinateneingabe */

/**
 * Eingabe aus der Befehlszeile zu einem Punkt machen.
 *
 * Geläufige Schreibweisen:
 *   12,5 8     oder 12,5; 8    absolute Koordinaten
 *   @3 4       oder @3;4       relativ zum letzten Punkt
 *   @5<45                      relativ, polar: Länge und Winkel
 *   5<45                       ebenso (das @ darf fehlen)
 *   5                          nur Länge – Richtung kommt vom Zeiger
 *                              oder von der Spur (dynamische Eingabe)
 *
 * TRENNZEICHEN: Das Komma ist in dieser Anwendung durchgehend
 * Dezimaltrennzeichen – „3,4" ist drei Komma vier und nicht x = 3,
 * y = 4. Koordinaten werden deshalb mit Semikolon oder Leerzeichen
 * getrennt, wie in der deutschen Tabellenkalkulation. Ein Komma, hinter
 * dem keine Ziffer steht, gilt trotzdem als Trenner, damit „3, 4" nicht
 * scheitert. Wer in AutoCAD „3,4" gewohnt ist, bekommt einen Hinweis
 * statt eines stillen Fehlschlags.
 *
 * @param {string} text
 * @param {Object} basis - letzter Punkt, für relative Angaben
 * @param {number} richtung - Winkel in Grad für die reine Längenangabe
 * @returns {Object|null} { u, v, art } oder { fehler } mit Begründung
 */
function cadEingabePunkt(text, basis, richtung) {
  const roh = String(text || "").trim();
  if (!roh) return null;
  const relativ = roh[0] === "@";
  const rest = relativ ? roh.slice(1).trim() : roh;
  const zahl = (s) => {
    const z = parseFloat(String(s).trim().replace(",", "."));
    return Number.isFinite(z) ? z : null;
  };

  // Polar: Länge<Winkel
  if (rest.indexOf("<") >= 0) {
    const teile = rest.split("<");
    const l = zahl(teile[0]), w = zahl(teile[1]);
    if (l === null || w === null) return null;
    const b = basis || { u: 0, v: 0 };
    return { u: b.u + l * Math.cos(cadRad(w)), v: b.v + l * Math.sin(cadRad(w)),
      art: "polar" };
  }

  // Zwei Koordinaten, getrennt durch Semikolon, Leerzeichen oder Komma.
  // Das Komma ist Dezimaltrennzeichen, deshalb gilt es als Trenner nur,
  // wenn danach keine Ziffer folgt – wie beim Formelknoten.
  const teile = rest.split(/\s*;\s*|\s+|,(?!\d)/).filter((t) => t !== "");
  if (teile.length >= 2) {
    const u = zahl(teile[0]), v = zahl(teile[1]);
    if (u === null || v === null) return null;
    const b = relativ ? (basis || { u: 0, v: 0 }) : { u: 0, v: 0 };
    return { u: b.u + u, v: b.v + v, art: relativ ? "relativ" : "absolut" };
  }

  // Nur eine Zahl: Länge in die gegebene Richtung
  if (teile.length === 1) {
    const l = zahl(teile[0]);
    if (l === null) {
      return { fehler: `„${roh}“ ist weder eine Zahl noch ein Punkt. `
        + "Zwei Koordinaten mit Semikolon oder Leerzeichen trennen (3;4), "
        + "polar mit Länge<Winkel (5<45)." };
    }
    if (!basis) {
      return { fehler: `„${roh}“ wurde als eine Zahl gelesen – für eine Länge fehlt hier `
        + "der Ausgangspunkt. Zwei Koordinaten mit Semikolon oder Leerzeichen trennen "
        + "(3;4 oder 3 4); das Komma ist Dezimaltrennzeichen." };
    }
    if (richtung === undefined || richtung === null) {
      return { fehler: `„${roh}“ wurde als Länge ${cadZahlText(l)} m gelesen, aber die `
        + "Richtung ist offen. Richtung mit dem Zeiger angeben oder zwei Koordinaten "
        + "mit Semikolon trennen (3;4) – das Komma ist Dezimaltrennzeichen." };
    }
    return { u: basis.u + l * Math.cos(cadRad(richtung)),
      v: basis.v + l * Math.sin(cadRad(richtung)), art: "laenge" };
  }
  return { fehler: `„${roh}“ ist nicht zu lesen.` };
}

/** Zahl mit Dezimalkomma. */
function cadZahlText(wert, stellen) {
  if (!Number.isFinite(wert)) return "–";
  return Number(wert).toFixed(stellen === undefined ? 3 : stellen).replace(".", ",");
}

/** Nur eine Zahl lesen – für Abstände, Winkel, Anzahlen. */
function cadEingabeZahl(text) {
  const z = parseFloat(String(text || "").trim().replace(",", "."));
  return Number.isFinite(z) ? z : null;
}

/* --------------------------------------------------------- Auswahl */

/**
 * Auswahl mit einem Rahmen.
 *
 * Wie in AutoCAD entscheidet die Zugrichtung: von links nach rechts ein
 * **Fenster** – nur was ganz darin liegt; von rechts nach links
 * **Kreuzen** – alles, was den Rahmen berührt. Die Oberfläche zeichnet
 * das Fenster blau mit durchgezogenem Rand, das Kreuzen grün gestrichelt.
 *
 * Die Zugrichtung wird ausdrücklich übergeben, weil sie am Bildschirm
 * gilt: Je nach Blickrichtung kann die u-Achse der Arbeitsebene nach
 * links zeigen, und dann wäre „p2.u < p1.u" das Gegenteil von dem, was
 * der Anwender gezogen hat.
 *
 * @param {boolean} kreuzenFlag - true = Kreuzen, false = Fenster
 * @returns {{ids:Array, art:"fenster"|"kreuzen"}}
 */
function cadAuswahlRahmen(p1, p2, kanten, punkte, kreuzenFlag) {
  const links = Math.min(p1.u, p2.u), rechts = Math.max(p1.u, p2.u);
  const unten = Math.min(p1.v, p2.v), oben = Math.max(p1.v, p2.v);
  const kreuzen = kreuzenFlag === undefined ? p2.u < p1.u : !!kreuzenFlag;
  const drin = (q) => q.u >= links - CAD_EPS && q.u <= rechts + CAD_EPS
    && q.v >= unten - CAD_EPS && q.v <= oben + CAD_EPS;

  const ecken = [{ u: links, v: unten }, { u: rechts, v: unten },
    { u: rechts, v: oben }, { u: links, v: oben }];
  const schneidetRahmen = (a, b) => {
    for (let i = 0; i < 4; i++) {
      const s = cadSchnitt(a, b, ecken[i], ecken[(i + 1) % 4]);
      if (s && s.t >= -1e-9 && s.t <= 1 + 1e-9 && s.s >= -1e-9 && s.s <= 1 + 1e-9) return true;
    }
    return false;
  };

  const ids = [];
  (kanten || []).forEach((k) => {
    const beide = drin(k.a) && drin(k.b);
    if (kreuzen ? (beide || drin(k.a) || drin(k.b) || schneidetRahmen(k.a, k.b)) : beide) {
      ids.push({ id: k.id, quelle: k.quelle });
    }
  });
  (punkte || []).forEach((p) => {
    if (drin(p)) ids.push({ id: p.id, quelle: p.quelle });
  });
  return { ids, art: kreuzen ? "kreuzen" : "fenster" };
}

/** Das Objekt unter dem Zeiger – die nächste Kante innerhalb der Fangweite. */
function cadAuswahlPunkt(ziel, kanten, punkte, radius) {
  const r = radius === undefined ? 0.25 : radius;
  let bester = null;
  (punkte || []).forEach((p) => {
    const d = Math.hypot(p.u - ziel.u, p.v - ziel.v);
    if (d <= r && (!bester || d < bester.d)) bester = { id: p.id, quelle: p.quelle, d };
  });
  (kanten || []).forEach((k) => {
    const d = cadAbstandStrecke(ziel, k.a, k.b);
    if (d <= r && (!bester || d < bester.d)) bester = { id: k.id, quelle: k.quelle, d };
  });
  return bester;
}

/* ------------------------------------------------ Änderungsbefehle */

/** Punkt um einen Vektor verschieben. */
const cadVerschiebePunkt = (p, d) => ({ u: p.u + d.u, v: p.v + d.v });

/** Punkt um eine Mitte drehen (Winkel in Grad, gegen den Uhrzeigersinn). */
function cadDrehePunkt(p, mitte, grad) {
  const w = cadRad(grad), du = p.u - mitte.u, dv = p.v - mitte.v;
  return { u: mitte.u + du * Math.cos(w) - dv * Math.sin(w),
    v: mitte.v + du * Math.sin(w) + dv * Math.cos(w) };
}

/** Punkt an der Geraden a–b spiegeln. */
function cadSpiegelePunkt(p, a, b) {
  const f = cadLotfuss(p, a, b);
  return { u: 2 * f.u - p.u, v: 2 * f.v - p.v };
}

/** Punkt am Mittelpunkt skalieren. */
function cadSkalierePunkt(p, mitte, faktor) {
  return { u: mitte.u + (p.u - mitte.u) * faktor, v: mitte.v + (p.v - mitte.v) * faktor };
}

/**
 * Kante parallel versetzen.
 *
 * Die Seite bestimmt der Punkt, auf den gezeigt wird – wie beim
 * Versetzen in AutoCAD. Senkrecht zur Kante wird um `abstand`
 * verschoben.
 */
function cadVersetzen(kante, abstand, seitePunkt) {
  const du = kante.b.u - kante.a.u, dv = kante.b.v - kante.a.v;
  const l = Math.hypot(du, dv);
  if (l < CAD_EPS) return null;
  // Normale nach links der Richtung a→b
  let nu = -dv / l, nv = du / l;
  if (seitePunkt) {
    const f = cadLotfuss(seitePunkt, kante.a, kante.b);
    const su = seitePunkt.u - f.u, sv = seitePunkt.v - f.v;
    if (su * nu + sv * nv < 0) { nu = -nu; nv = -nv; }
  }
  return {
    a: { u: kante.a.u + nu * abstand, v: kante.a.v + nv * abstand },
    b: { u: kante.b.u + nu * abstand, v: kante.b.v + nv * abstand },
  };
}

/**
 * Stutzen: den Teil der Kante wegnehmen, auf den gezeigt wurde.
 *
 * Geschnitten wird an den Schnittpunkten mit den Schneidkanten. Liegt
 * der angeklickte Punkt zwischen zwei Schnittpunkten, bleiben zwei
 * Reststücke – dann wird die Kante geteilt. Das entspricht dem
 * Verhalten von AutoCAD und ist der Grund, warum der Befehl zwei
 * Ergebniskanten zurückgeben kann.
 *
 * @returns {{reste:Array}|null} reste sind {a,b}; leer heißt: ganz weg
 */
function cadStutzen(kante, schneidkanten, zeigePunkt) {
  const l = cadAbstand(kante.a, kante.b);
  if (l < CAD_EPS) return null;
  const ts = [0, 1];
  (schneidkanten || []).forEach((s) => {
    if (s === kante) return;
    const t = cadSchnitt(kante.a, kante.b, s.a, s.b);
    if (!t) return;
    if (t.t <= CAD_EPS || t.t >= 1 - CAD_EPS) return;    // Endpunkt zählt nicht
    if (t.s < -1e-9 || t.s > 1 + 1e-9) return;           // außerhalb der Schneidkante
    ts.push(t.t);
  });
  if (ts.length === 2) return null;                      // nichts zu schneiden
  ts.sort((a, b) => a - b);
  const f = cadLotfuss(zeigePunkt, kante.a, kante.b);
  const tz = Math.max(0, Math.min(1, f.t));
  // Abschnitt finden, in dem der Zeigepunkt liegt
  let i = 0;
  while (i < ts.length - 2 && tz > ts[i + 1]) i += 1;
  const punkt = (t) => ({ u: kante.a.u + t * (kante.b.u - kante.a.u),
    v: kante.a.v + t * (kante.b.v - kante.a.v) });
  const reste = [];
  for (let j = 0; j < ts.length - 1; j++) {
    if (j === i) continue;                               // dieses Stück fällt weg
    if (ts[j + 1] - ts[j] < 1e-9) continue;
    reste.push({ a: punkt(ts[j]), b: punkt(ts[j + 1]) });
  }
  return { reste, entfernt: { a: punkt(ts[i]), b: punkt(ts[i + 1]) } };
}

/**
 * Dehnen: das Ende, auf das gezeigt wurde, bis zur nächsten Grenzkante
 * verlängern.
 */
function cadDehnen(kante, grenzkanten, zeigePunkt) {
  const f = cadLotfuss(zeigePunkt, kante.a, kante.b);
  const amAnfang = f.t < 0.5;
  const fest = amAnfang ? kante.b : kante.a;
  const los = amAnfang ? kante.a : kante.b;
  let besterT = null, besterPunkt = null;
  (grenzkanten || []).forEach((g) => {
    if (g === kante) return;
    const s = cadSchnitt(fest, los, g.a, g.b);
    if (!s) return;
    if (s.s < -1e-9 || s.s > 1 + 1e-9) return;           // außerhalb der Grenzkante
    if (s.t <= 1 + CAD_EPS) return;                      // liegt nicht hinter dem Ende
    if (besterT === null || s.t < besterT) { besterT = s.t; besterPunkt = { u: s.u, v: s.v }; }
  });
  if (!besterPunkt) return null;
  return amAnfang ? { a: besterPunkt, b: kante.b } : { a: kante.a, b: besterPunkt };
}

/**
 * Ecke: zwei Kanten auf ihren Schnittpunkt stutzen oder dehnen.
 *
 * Das ist „Abrunden mit Halbmesser null". Ein wirklicher Rundungsbogen
 * ließe sich im Modell dieser Anwendung nicht ablegen – es kennt nur
 * gerade Bauteile; deshalb wird die Ecke gebildet und nicht gerundet.
 * Welches Ende stehen bleibt, entscheidet der Punkt, auf den gezeigt
 * wurde: das nähere Ende wandert auf den Schnittpunkt.
 */
function cadEcke(kante1, zeige1, kante2, zeige2) {
  const s = cadSchnitt(kante1.a, kante1.b, kante2.a, kante2.b);
  if (!s) return null;
  const ziehen = (k, zeige) => {
    const f = cadLotfuss(zeige, k.a, k.b);
    // das Ende, das dem Zeigepunkt näher liegt, wird auf den Schnitt gelegt
    return f.t < 0.5 ? { a: { u: s.u, v: s.v }, b: k.b } : { a: k.a, b: { u: s.u, v: s.v } };
  };
  return { eins: ziehen(kante1, zeige1), zwei: ziehen(kante2, zeige2),
    punkt: { u: s.u, v: s.v } };
}

/**
 * Rechteckige Reihe: Anzahl und Abstand in beide Richtungen.
 *
 * @returns {Array} Verschiebevektoren ohne den Ursprung (der bleibt)
 */
function cadReiheRechteck(spalten, zeilen, abstandU, abstandV) {
  const v = [];
  const ns = Math.max(1, Math.round(spalten)), nz = Math.max(1, Math.round(zeilen));
  for (let i = 0; i < ns; i++) {
    for (let j = 0; j < nz; j++) {
      if (i === 0 && j === 0) continue;
      v.push({ u: i * abstandU, v: j * abstandV });
    }
  }
  return v;
}

/**
 * Runde Reihe: Anzahl und Gesamtwinkel um eine Mitte.
 *
 * @returns {Array} Drehwinkel ohne den Ursprung
 */
function cadReiheRund(anzahl, gesamtwinkel) {
  const n = Math.max(1, Math.round(anzahl));
  const voll = Math.abs(Math.abs(gesamtwinkel) - 360) < 1e-9;
  const teiler = voll ? n : Math.max(1, n - 1);
  const w = [];
  for (let i = 1; i < n; i++) w.push((gesamtwinkel * i) / teiler);
  return w;
}

/* ---------------------------------------------------------- Befehle */

/**
 * Befehlskatalog.
 *
 * `kurz` sind die Kürzel, mit denen der Befehl in der Befehlszeile
 * aufgerufen wird: zuerst das deutsche, dann das aus AutoCAD gewohnte
 * englische. Wer L drückt, bekommt die Linie – egal ob er deutsch oder
 * englisch gewohnt ist.
 *
 * `schritte` beschreibt, was der Befehl nacheinander verlangt. Die
 * Oberfläche führt danach durch den Befehl und zeigt die Aufforderung
 * in der Befehlszeile, wie man es kennt.
 */
const CAD_BEFEHLE = {
  linie: {
    name: "Linie", gruppe: "zeichnen", kurz: ["l", "li", "linie", "line"],
    hinweis: "Stab oder Bauteilachse aus einer Punktfolge. Enter beendet den Zug.",
    schritte: [{ art: "punkt", text: "Anfangspunkt" },
      { art: "punkt", text: "nächster Punkt oder [Enter beendet]", wiederholt: true }],
  },
  rechteck: {
    name: "Rechteck", gruppe: "zeichnen", kurz: ["re", "rec", "rechteck", "rectang"],
    hinweis: "Vier Linien über zwei gegenüberliegende Ecken.",
    schritte: [{ art: "punkt", text: "erste Ecke" }, { art: "punkt", text: "andere Ecke" }],
  },
  polygon: {
    name: "Polygon", gruppe: "zeichnen", kurz: ["pol", "polygon"],
    hinweis: "Regelmäßiges Vieleck über Mitte und Eckpunkt.",
    schritte: [{ art: "zahl", text: "Anzahl der Seiten", standard: 6 },
      { art: "punkt", text: "Mittelpunkt" }, { art: "punkt", text: "Eckpunkt" }],
  },
  verschieben: {
    name: "Verschieben", gruppe: "aendern", kurz: ["v", "vs", "verschieben", "m", "move"],
    hinweis: "Auswahl um einen Vektor verschieben.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" },
      { art: "punkt", text: "Basispunkt" }, { art: "punkt", text: "Zielpunkt" }],
  },
  kopieren: {
    name: "Kopieren", gruppe: "aendern", kurz: ["ko", "kopieren", "cp", "copy"],
    hinweis: "Auswahl mehrfach versetzt anlegen. Enter beendet.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" },
      { art: "punkt", text: "Basispunkt" },
      { art: "punkt", text: "Zielpunkt oder [Enter beendet]", wiederholt: true }],
  },
  drehen: {
    name: "Drehen", gruppe: "aendern", kurz: ["dh", "drehen", "ro", "rotate"],
    hinweis: "Auswahl um einen Punkt drehen. Winkel in Grad, gegen den Uhrzeigersinn.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" },
      { art: "punkt", text: "Drehpunkt" }, { art: "winkel", text: "Drehwinkel" }],
  },
  spiegeln: {
    name: "Spiegeln", gruppe: "aendern", kurz: ["sp", "spiegeln", "mi", "mirror"],
    hinweis: "Auswahl an einer Achse spiegeln.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" },
      { art: "punkt", text: "erster Punkt der Spiegelachse" },
      { art: "punkt", text: "zweiter Punkt der Spiegelachse" },
      { art: "wahl", text: "Quelle löschen?", werte: [["nein", "Nein"], ["ja", "Ja"]] }],
  },
  versetzen: {
    name: "Versetzen", gruppe: "aendern", kurz: ["vt", "versetzen", "o", "offset"],
    hinweis: "Parallele im eingegebenen Abstand – die Seite bestimmt der Zeiger.",
    schritte: [{ art: "zahl", text: "Abstand [m]", standard: 0.25 },
      { art: "objekt", text: "Objekt wählen" },
      { art: "punkt", text: "Seite angeben" }],
  },
  stutzen: {
    name: "Stutzen", gruppe: "aendern", kurz: ["st", "stutzen", "tr", "trim"],
    hinweis: "Überstand bis zur nächsten Kante wegnehmen. Alle Objekte sind Schneidkanten.",
    schritte: [{ art: "objektPunkt", text: "zu stutzendes Stück anklicken", wiederholt: true }],
  },
  dehnen: {
    name: "Dehnen", gruppe: "aendern", kurz: ["de", "dehnen", "ex", "extend"],
    hinweis: "Ende bis zur nächsten Kante verlängern. Alle Objekte sind Grenzkanten.",
    schritte: [{ art: "objektPunkt", text: "zu dehnendes Ende anklicken", wiederholt: true }],
  },
  ecke: {
    name: "Ecke", gruppe: "aendern", kurz: ["ec", "ecke", "f", "fillet", "ab", "abrunden"],
    hinweis: "Zwei Kanten auf ihren Schnittpunkt bringen (Halbmesser null).",
    schritte: [{ art: "objektPunkt", text: "erste Kante" },
      { art: "objektPunkt", text: "zweite Kante" }],
  },
  reihe: {
    name: "Reihe", gruppe: "aendern", kurz: ["ar", "reihe", "array"],
    hinweis: "Rechteckige Reihe aus Spalten, Zeilen und Abständen.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" },
      { art: "zahl", text: "Spalten", standard: 3 },
      { art: "zahl", text: "Zeilen", standard: 2 },
      { art: "zahl", text: "Abstand Spalten [m]", standard: 6 },
      { art: "zahl", text: "Abstand Zeilen [m]", standard: 6 }],
  },
  loeschen: {
    name: "Löschen", gruppe: "aendern", kurz: ["lö", "loe", "loeschen", "e", "erase", "del"],
    hinweis: "Ausgewählte Objekte entfernen.",
    schritte: [{ art: "auswahl", text: "Objekte wählen" }],
  },
  mass: {
    name: "Maß", gruppe: "beschriften", kurz: ["bm", "mass", "dli", "dimlinear"],
    hinweis: "Längenmaß zwischen zwei Punkten. Ob waagerecht oder senkrecht gemessen "
      + "wird, entscheidet die Richtung, in die man die Maßlinie zieht.",
    schritte: [{ art: "punkt", text: "erster Messpunkt" },
      { art: "punkt", text: "zweiter Messpunkt" },
      { art: "punkt", text: "Lage der Maßlinie" }],
  },
  massAusgerichtet: {
    name: "Maß ausgerichtet", gruppe: "beschriften",
    kurz: ["bma", "massa", "dal", "dimaligned"],
    hinweis: "Längenmaß parallel zur gemessenen Strecke – der wahre Abstand, "
      + "nicht seine Waagerechte oder Senkrechte.",
    schritte: [{ art: "punkt", text: "erster Messpunkt" },
      { art: "punkt", text: "zweiter Messpunkt" },
      { art: "punkt", text: "Lage der Maßlinie" }],
  },
  masskette: {
    name: "Maßkette", gruppe: "beschriften", kurz: ["bmk", "masskette", "dco", "kette"],
    hinweis: "Mehrere Maße auf einer Linie. Punkte nacheinander angeben, Enter "
      + "schließt die Kette ab, dann die Lage der Maßlinie zeigen.",
    schritte: [{ art: "punkt", text: "Punkt der Kette oder [Enter schließt ab]",
      wiederholt: true, weiter: true },
    { art: "punkt", text: "Lage der Maßlinie" },
    { art: "wahl", text: "Gesamtmaß darunter?", standard: "ja",
      werte: [["ja", "Ja"], ["nein", "Nein"]] }],
  },
  winkelmass: {
    name: "Winkelmaß", gruppe: "beschriften", kurz: ["bmw", "winkelmass", "dan", "dimangular"],
    hinweis: "Winkel zwischen zwei Schenkeln. Erst den Scheitel, dann je einen "
      + "Punkt auf beiden Schenkeln, zuletzt den Halbmesser des Bogens.",
    schritte: [{ art: "punkt", text: "Scheitelpunkt" },
      { art: "punkt", text: "Punkt auf dem ersten Schenkel" },
      { art: "punkt", text: "Punkt auf dem zweiten Schenkel" },
      { art: "punkt", text: "Lage des Bogens" }],
  },
  koordinatenmass: {
    name: "Koordinatenmaß", gruppe: "beschriften", kurz: ["km", "koordinatenmass", "dor"],
    hinweis: "Rechtswert oder Hochwert an einem Punkt, mit Fahne.",
    schritte: [{ art: "punkt", text: "Punkt" },
      { art: "punkt", text: "Lage der Fahne" },
      { art: "wahl", text: "welcher Wert", standard: "u",
        werte: [["u", "Rechtswert (waagerecht)"], ["v", "Hochwert (senkrecht)"]] }],
  },
  hoehenkote: {
    name: "Höhenkote", gruppe: "beschriften", kurz: ["hk", "hoehenkote", "kote"],
    hinweis: "Dreieck mit Höhenangabe, wie im Schnitt. Die Höhe ist die "
      + "senkrechte Koordinate des Punktes.",
    schritte: [{ art: "punkt", text: "Punkt der Höhenlage" },
      { art: "text", text: "Bezug (z. B. OK FFB) oder [Enter für keinen]", leerErlaubt: true }],
  },
  text: {
    name: "Text", gruppe: "beschriften", kurz: ["t", "text", "dt", "mt"],
    hinweis: "Freier Text an einem Punkt. Die Texthöhe gilt in Metern und "
      + "bestimmt die Größe auf dem Plan.",
    schritte: [{ art: "punkt", text: "Einfügepunkt" },
      { art: "text", text: "Text" }],
  },
  hinweislinie: {
    name: "Hinweislinie", gruppe: "beschriften", kurz: ["hl", "hinweis", "le", "leader"],
    hinweis: "Text mit Fahne auf einen Punkt – für Positionsnummern und Bauteilangaben.",
    schritte: [{ art: "punkt", text: "Bezugspunkt (Pfeilspitze)" },
      { art: "punkt", text: "Knickpunkt der Fahne" },
      { art: "text", text: "Text" }],
  },
  messen: {
    name: "Messen", gruppe: "messen", kurz: ["me", "messen", "di", "dist"],
    hinweis: "Abstand, Winkel und Koordinatendifferenz zweier Punkte.",
    schritte: [{ art: "punkt", text: "erster Punkt" }, { art: "punkt", text: "zweiter Punkt" }],
  },
  flaeche: {
    name: "Fläche", gruppe: "messen", kurz: ["fl", "flaeche", "aa", "area"],
    hinweis: "Fläche und Umfang eines Punktzugs. Enter schließt und rechnet.",
    schritte: [{ art: "punkt", text: "Punkt des Umrings oder [Enter rechnet]", wiederholt: true }],
  },
  zurueck: {
    name: "Zurück", gruppe: "sonstiges", kurz: ["z", "zu", "zurueck", "u", "undo"],
    hinweis: "Den letzten Schritt zurücknehmen.", sofort: true,
  },
  wieder: {
    name: "Wiederherstellen", gruppe: "sonstiges", kurz: ["w", "wieder", "r", "redo"],
    hinweis: "Einen zurückgenommenen Schritt wiederholen.", sofort: true,
  },
  zoomGrenzen: {
    name: "Zoom Grenzen", gruppe: "sonstiges", kurz: ["zg", "zoomg", "ze", "zoome"],
    hinweis: "Alles ins Bild rücken.", sofort: true,
  },
  abbrechen: {
    name: "Abbrechen", gruppe: "sonstiges", kurz: ["esc", "abbrechen", "cancel"],
    hinweis: "Laufenden Befehl abbrechen.", sofort: true,
  },
};

/**
 * Befehl aus der Eingabe bestimmen.
 *
 * Gesucht wird zuerst nach genauer Übereinstimmung eines Kürzels, dann
 * nach dem Anfang des Namens. Groß- und Kleinschreibung spielen keine
 * Rolle, ebenso wenig Umlaute: „loeschen" findet „Löschen".
 */
function cadBefehlFinden(text) {
  const t = String(text || "").trim().toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  if (!t) return null;
  const vereinfacht = (s) => String(s).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  let gefunden = null;
  Object.keys(CAD_BEFEHLE).forEach((id) => {
    if (gefunden) return;
    const b = CAD_BEFEHLE[id];
    if ((b.kurz || []).some((k) => vereinfacht(k) === t)) gefunden = { id, befehl: b };
  });
  if (gefunden) return gefunden;
  Object.keys(CAD_BEFEHLE).forEach((id) => {
    if (gefunden) return;
    const b = CAD_BEFEHLE[id];
    if (vereinfacht(b.name).indexOf(t) === 0) gefunden = { id, befehl: b };
  });
  return gefunden;
}

/** Fläche eines geschlossenen Punktzugs (Gaußsche Trapezformel). */
function cadFlaeche(punkte) {
  const p = punkte || [];
  if (p.length < 3) return { flaeche: 0, umfang: 0 };
  let a = 0, u = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length];
    a += q.u * r.v - r.u * q.v;
    u += Math.hypot(r.u - q.u, r.v - q.v);
  }
  return { flaeche: Math.abs(a) / 2, umfang: u };
}

/* ------------------------------------------------------------- Griffe */

/**
 * Griffe der Auswahl, nach Lage zusammengefasst.
 *
 * Ein Griff an einer Stelle kann zu mehreren Objekten gehören: an einem
 * Fachwerkknoten treffen sich vier Stäbe. Fasst man dort an, sollen alle
 * vier mitgehen – sonst reißt das Tragwerk auseinander. Deshalb werden
 * die Griffe nach ihrer Lage gruppiert und tragen alle Einträge, die
 * dort hängen.
 *
 * Jede Kante bekommt drei Griffe: beide Enden zum Strecken und die Mitte
 * zum Verschieben des ganzen Teils. Punktbauteile bekommen einen.
 *
 * @param {Array} kanten - [{id, quelle, a, b}]
 * @param {Array} punkte - [{id, quelle, u, v}]
 * @param {Array} auswahl - [{id, quelle}]
 * @returns {Array} [{ u, v, eintraege: [{ id, quelle, rolle }] }]
 */
function cadGriffeSammeln(kanten, punkte, auswahl) {
  const gewaehlt = (o) => (auswahl || []).some((r) => r.id === o.id && r.quelle === o.quelle);
  const gruppen = [];
  const schluessel = 1e6;                              // Zusammenfassen auf 1 µm
  const nimm = (u, v, id, quelle, rolle, teil) => {
    const ru = Math.round(u * schluessel), rv = Math.round(v * schluessel);
    let g = gruppen.find((x) => x.ru === ru && x.rv === rv);
    if (!g) { g = { ru, rv, u, v, eintraege: [] }; gruppen.push(g); }
    g.eintraege.push({ id, quelle, rolle, teil });
  };
  (kanten || []).filter(gewaehlt).forEach((k) => {
    nimm(k.a.u, k.a.v, k.id, k.quelle, "a");
    nimm(k.b.u, k.b.v, k.id, k.quelle, "b");
    nimm((k.a.u + k.b.u) / 2, (k.a.v + k.b.v) / 2, k.id, k.quelle, "mitte");
  });
  (punkte || []).filter(gewaehlt).forEach((p) =>
    nimm(p.u, p.v, p.id, p.quelle, "punkt", p.teil));
  return gruppen.map((g) => ({ u: g.u, v: g.v, eintraege: g.eintraege }));
}

/** Den Griff unter dem Zeiger finden. */
function cadGriffTreffer(griffe, ziel, radius) {
  const r = radius === undefined ? 0.2 : radius;
  let bester = null;
  (griffe || []).forEach((g, i) => {
    const d = Math.hypot(g.u - ziel.u, g.v - ziel.v);
    if (d <= r && (!bester || d < bester.d)) bester = { index: i, griff: g, d };
  });
  return bester;
}

/**
 * Betriebsarten eines angefassten Griffs.
 *
 * Mit der Leertaste wird durchgeschaltet, wie in AutoCAD. Strecken ist
 * die erste und häufigste: der angefasste Punkt wandert, der Rest
 * bleibt stehen.
 */
const CAD_GRIFF_MODI = [
  { id: "strecken", name: "Strecken", frage: "Streckpunkt" },
  { id: "verschieben", name: "Verschieben", frage: "Zielpunkt" },
  { id: "drehen", name: "Drehen", frage: "Drehwinkel oder Punkt" },
  { id: "skalieren", name: "Skalieren", frage: "Faktor oder Punkt" },
  { id: "spiegeln", name: "Spiegeln", frage: "zweiter Punkt der Achse" },
];

/**
 * Was ein Griffzug aus einer Kante macht.
 *
 * @param {Object} kante - { a, b } der Kante vor der Änderung
 * @param {Array} rollen - welche Rollen dieser Kante am Griff hängen
 * @param {Object} griff - Lage des angefassten Griffs
 * @param {Object} ziel - wohin gezogen wird
 * @param {string} modus - aus CAD_GRIFF_MODI
 * @returns {{a,b}|null} die geänderte Kante, oder null wenn unverändert
 */
function cadGriffAnwenden(kante, rollen, griff, ziel, modus) {
  const d = { u: ziel.u - griff.u, v: ziel.v - griff.v };
  if (modus === "verschieben") {
    return { a: cadVerschiebePunkt(kante.a, d), b: cadVerschiebePunkt(kante.b, d) };
  }
  if (modus === "drehen") {
    const w = cadWinkel(griff, ziel);
    return { a: cadDrehePunkt(kante.a, griff, w), b: cadDrehePunkt(kante.b, griff, w) };
  }
  if (modus === "skalieren") {
    const f = cadAbstand(griff, ziel);
    if (f < 1e-9) return null;
    return { a: cadSkalierePunkt(kante.a, griff, f), b: cadSkalierePunkt(kante.b, griff, f) };
  }
  if (modus === "spiegeln") {
    if (cadAbstand(griff, ziel) < 1e-9) return null;
    return { a: cadSpiegelePunkt(kante.a, griff, ziel), b: cadSpiegelePunkt(kante.b, griff, ziel) };
  }
  // Strecken: nur die Enden wandern, die wirklich am Griff hängen
  const neu = { a: { u: kante.a.u, v: kante.a.v }, b: { u: kante.b.u, v: kante.b.v } };
  let geaendert = false;
  rollen.forEach((rolle) => {
    if (rolle === "a") { neu.a = { u: ziel.u, v: ziel.v }; geaendert = true; }
    else if (rolle === "b") { neu.b = { u: ziel.u, v: ziel.v }; geaendert = true; }
    else if (rolle === "mitte") {
      neu.a = cadVerschiebePunkt(neu.a, d);
      neu.b = cadVerschiebePunkt(neu.b, d);
      geaendert = true;
    }
  });
  return geaendert ? neu : null;
}

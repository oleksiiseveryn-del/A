/**
 * Bildschirmauflage des CAD-Betriebs.
 *
 * Über der räumlichen Skizze liegt eine SVG-Fläche, die alles zeichnet,
 * was in Bildpunkten gleich groß bleiben muss: Fangmarke, Spurlinie,
 * Gummiband, Fadenkreuz, Auswahlrahmen, Griffe und die dynamische
 * Eingabe. In Bildpunkten, weil eine Fangmarke bei jedem Zoom gleich
 * groß sein muss – sonst trifft man sie nicht.
 *
 * Die Marken folgen der gewohnten Form:
 *   Quadrat   Endpunkt
 *   Dreieck   Mittelpunkt
 *   Kreuz     Schnittpunkt
 *   Kreis     Zentrum
 *   Winkel    Lot
 *   Raute     Viertelpunkt
 *   Sanduhr   Nächster
 *
 * Das Auswahlfenster folgt der gewohnten Farbgebung: von links nach
 * rechts blau mit durchgezogenem Rand (nur ganz Umschlossenes), von
 * rechts nach links grün gestrichelt (alles Berührte).
 *
 * Diese Datei zeichnet nur. Was gefangen, gewählt und geändert wird,
 * entscheidet der CAD-Kern und die Steuerung.
 */

/** Größen der Auflage in Bildpunkten. */
const CADV = {
  marke: 9, griff: 7, fadenkreuz: 14, treffer: 12,
};

function cadvEscape(text) {
  return String(text === undefined || text === null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Eine Fangmarke in ihrer Form zeichnen. */
function cadvMarke(x, y, marke) {
  const r = CADV.marke / 2;
  const k = "cadv-marke";
  switch (marke) {
    case "quadrat":
      return `<rect x="${(x - r).toFixed(1)}" y="${(y - r).toFixed(1)}" `
        + `width="${CADV.marke}" height="${CADV.marke}" class="${k}"/>`;
    case "dreieck":
      return `<polygon points="${x.toFixed(1)},${(y - r - 1).toFixed(1)} `
        + `${(x - r - 1).toFixed(1)},${(y + r).toFixed(1)} `
        + `${(x + r + 1).toFixed(1)},${(y + r).toFixed(1)}" class="${k}"/>`;
    case "kreuz":
      return `<path d="M ${(x - r).toFixed(1)} ${(y - r).toFixed(1)} L ${(x + r).toFixed(1)} ${(y + r).toFixed(1)} `
        + `M ${(x + r).toFixed(1)} ${(y - r).toFixed(1)} L ${(x - r).toFixed(1)} ${(y + r).toFixed(1)}" class="${k}"/>`;
    case "kreis":
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + 1}" class="${k}"/>`;
    case "lot":
      return `<path d="M ${(x - r).toFixed(1)} ${(y - r).toFixed(1)} L ${(x - r).toFixed(1)} ${(y + r).toFixed(1)} `
        + `L ${(x + r).toFixed(1)} ${(y + r).toFixed(1)} M ${(x - r).toFixed(1)} ${y.toFixed(1)} `
        + `L ${x.toFixed(1)} ${y.toFixed(1)} L ${x.toFixed(1)} ${(y + r).toFixed(1)}" class="${k}"/>`;
    case "raute":
      return `<polygon points="${x.toFixed(1)},${(y - r - 1).toFixed(1)} ${(x + r + 1).toFixed(1)},${y.toFixed(1)} `
        + `${x.toFixed(1)},${(y + r + 1).toFixed(1)} ${(x - r - 1).toFixed(1)},${y.toFixed(1)}" class="${k}"/>`;
    case "sanduhr":
      return `<polygon points="${(x - r).toFixed(1)},${(y - r).toFixed(1)} ${(x + r).toFixed(1)},${(y - r).toFixed(1)} `
        + `${(x - r).toFixed(1)},${(y + r).toFixed(1)} ${(x + r).toFixed(1)},${(y + r).toFixed(1)}" class="${k}"/>`;
    default:
      return "";
  }
}

/**
 * Die ganze Auflage als SVG bauen.
 *
 * @param {Object} z - Zustand:
 *   groesse      { breite, hoehe } der Zeichenfläche in Bildpunkten
 *   zeiger       { x, y } Bildpunkt des Zeigers
 *   fang         { x, y, marke, name, kurz } getroffener Fangpunkt
 *   basis        { x, y } Ausgangspunkt des laufenden Schrittes
 *   gummiband    true, wenn von der Basis zum Zeiger gezogen wird
 *   spur         { winkel, laenge } der Ortho- oder Polarspur
 *   rahmen       { x1, y1, x2, y2, art } Auswahlrahmen
 *   griffe       [{ x, y, gewaehlt }] Griffe der Auswahl
 *   hervor       [{ x1, y1, x2, y2 }] hervorgehobene Kanten
 *   vorschau     [{ x1, y1, x2, y2 }] Vorschaulinien einer Änderung
 *   masstext     { text } für die dynamische Eingabe am Zeiger
 *   fadenkreuz   true für das CAD-Fadenkreuz statt des Pfeils
 */
function cadOverlaySVG(z) {
  const g = z.groesse || { breite: 0, hoehe: 0 };
  if (!g.breite || !g.hoehe) return "";
  let svg = "";

  /* Beschriftung ganz hinten: Maßlinien, Hilfslinien, Begrenzer und
     Maßzahlen. Sie sind Teil der Zeichnung, nicht der Bedienung, und
     sollen von Fangmarken und Griffen überdeckt werden, nicht
     umgekehrt. */
  if (z.anno) {
    (z.anno.linien || []).forEach((l) => {
      svg += `<line x1="${l.x1.toFixed(1)}" y1="${l.y1.toFixed(1)}" `
        + `x2="${l.x2.toFixed(1)}" y2="${l.y2.toFixed(1)}" `
        + `class="cadv-anno cadv-anno-${l.art}${l.gewaehlt ? " cadv-anno-warm" : ""}"/>`;
    });
    (z.anno.texte || []).forEach((t) => {
      const anker = t.anker === "mitte" ? "middle" : (t.anker === "rechts" ? "end" : "start");
      svg += `<text x="${t.x.toFixed(1)}" y="${t.y.toFixed(1)}" `
        + `transform="rotate(${(t.winkel || 0).toFixed(2)} ${t.x.toFixed(1)} ${t.y.toFixed(1)})" `
        + `text-anchor="${anker}" dominant-baseline="middle" `
        + `style="font-size:${t.hoehe.toFixed(1)}px" `
        + `class="cadv-annotext${t.gewaehlt ? " cadv-anno-warm" : ""}">`
        + `${cadvEscape(t.text)}</text>`;
    });
  }

  // hervorgehobene Kanten (Auswahl) zuerst, damit sie hinten liegen
  (z.hervor || []).forEach((k) => {
    svg += `<line x1="${k.x1.toFixed(1)}" y1="${k.y1.toFixed(1)}" `
      + `x2="${k.x2.toFixed(1)}" y2="${k.y2.toFixed(1)}" class="cadv-gewaehlt"/>`;
  });
  (z.vorschau || []).forEach((k) => {
    svg += `<line x1="${k.x1.toFixed(1)}" y1="${k.y1.toFixed(1)}" `
      + `x2="${k.x2.toFixed(1)}" y2="${k.y2.toFixed(1)}" class="cadv-vorschau"/>`;
  });

  // Spurlinie: über die ganze Zeichenfläche, wie die Polarspur in AutoCAD
  if (z.spur && z.basis && z.zeiger) {
    const dx = z.zeiger.x - z.basis.x, dy = z.zeiger.y - z.basis.y;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      const f = (g.breite + g.hoehe) / l;
      svg += `<line x1="${(z.basis.x - dx * f).toFixed(1)}" y1="${(z.basis.y - dy * f).toFixed(1)}" `
        + `x2="${(z.basis.x + dx * f).toFixed(1)}" y2="${(z.basis.y + dy * f).toFixed(1)}" `
        + `class="cadv-spur"/>`;
    }
  }

  // Gummiband vom Ausgangspunkt zum Zeiger
  if (z.gummiband && z.basis && z.zeiger) {
    svg += `<line x1="${z.basis.x.toFixed(1)}" y1="${z.basis.y.toFixed(1)}" `
      + `x2="${z.zeiger.x.toFixed(1)}" y2="${z.zeiger.y.toFixed(1)}" class="cadv-gummi"/>`;
    svg += `<circle cx="${z.basis.x.toFixed(1)}" cy="${z.basis.y.toFixed(1)}" r="3" class="cadv-basis"/>`;
  }

  // Auswahlrahmen
  if (z.rahmen) {
    const x = Math.min(z.rahmen.x1, z.rahmen.x2), y = Math.min(z.rahmen.y1, z.rahmen.y2);
    const b = Math.abs(z.rahmen.x2 - z.rahmen.x1), h = Math.abs(z.rahmen.y2 - z.rahmen.y1);
    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${b.toFixed(1)}" `
      + `height="${h.toFixed(1)}" class="cadv-rahmen cadv-${z.rahmen.art}"/>`;
  }

  // Griffe
  (z.griffe || []).forEach((p) => {
    const r = CADV.griff / 2;
    svg += `<rect x="${(p.x - r).toFixed(1)}" y="${(p.y - r).toFixed(1)}" `
      + `width="${CADV.griff}" height="${CADV.griff}" `
      + `class="cadv-griff${p.gewaehlt ? " cadv-griff-warm" : ""}"/>`;
  });

  // Fadenkreuz über die ganze Fläche – daran erkennt man ein CAD
  if (z.fadenkreuz && z.zeiger) {
    svg += `<line x1="0" y1="${z.zeiger.y.toFixed(1)}" x2="${g.breite}" `
      + `y2="${z.zeiger.y.toFixed(1)}" class="cadv-faden"/>`;
    svg += `<line x1="${z.zeiger.x.toFixed(1)}" y1="0" x2="${z.zeiger.x.toFixed(1)}" `
      + `y2="${g.hoehe}" class="cadv-faden"/>`;
    svg += `<rect x="${(z.zeiger.x - CADV.fadenkreuz / 2).toFixed(1)}" `
      + `y="${(z.zeiger.y - CADV.fadenkreuz / 2).toFixed(1)}" `
      + `width="${CADV.fadenkreuz}" height="${CADV.fadenkreuz}" class="cadv-pickbox"/>`;
  }

  // Fangmarke zuletzt, damit sie obenauf liegt
  if (z.fang) {
    svg += cadvMarke(z.fang.x, z.fang.y, z.fang.marke);
    if (z.fang.name) {
      svg += `<text x="${(z.fang.x + 12).toFixed(1)}" y="${(z.fang.y - 10).toFixed(1)}" `
        + `class="cadv-fangname">${cadvEscape(z.fang.name)}</text>`;
    }
  }

  // Dynamische Eingabe: Länge und Winkel am Zeiger
  if (z.masstext && z.zeiger) {
    const zeilen = Array.isArray(z.masstext) ? z.masstext : [z.masstext];
    // 12 px Festbreitenschrift misst gut 7,3 px je Zeichen
    const breite = Math.max.apply(null, zeilen.map((t) => String(t).length)) * 7.3 + 14;
    // Der Kasten weicht dem Rand aus, statt abgeschnitten zu werden:
    // rechts kein Platz mehr, dann links neben den Zeiger
    const rechts = z.zeiger.x + 16;
    const x = Math.max(4, rechts + breite <= g.breite - 4
      ? rechts : Math.min(z.zeiger.x - 16 - breite, g.breite - breite - 4));
    const y = Math.max(4, Math.min(z.zeiger.y + 16, g.hoehe - zeilen.length * 15 - 8));
    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${breite.toFixed(1)}" `
      + `height="${(zeilen.length * 15 + 4).toFixed(1)}" rx="3" class="cadv-dynbox"/>`;
    zeilen.forEach((t, i) => {
      svg += `<text x="${(x + 6).toFixed(1)}" y="${(y + 14 + i * 15).toFixed(1)}" `
        + `class="cadv-dyn">${cadvEscape(t)}</text>`;
    });
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" class="cadv-flaeche" `
    + `viewBox="0 0 ${g.breite} ${g.hoehe}" width="${g.breite}" height="${g.hoehe}">${svg}</svg>`;
}

/**
 * Zeile der dynamischen Eingabe: Länge und Winkel, wie sie beim Ziehen
 * am Zeiger stehen.
 */
function cadDynText(basis, ziel, fang) {
  const zeilen = [];
  if (basis) {
    const l = Math.hypot(ziel.u - basis.u, ziel.v - basis.v);
    const w = cadWinkelNormal((Math.atan2(ziel.v - basis.v, ziel.u - basis.u) * 180) / Math.PI);
    zeilen.push(`${cadZahlText(l, 3)} m   ${cadZahlText(w, 1)}°`);
    zeilen.push(`Δ ${cadZahlText(ziel.u - basis.u, 3)} / ${cadZahlText(ziel.v - basis.v, 3)}`);
  } else {
    zeilen.push(`${cadZahlText(ziel.u, 3)} / ${cadZahlText(ziel.v, 3)}`);
  }
  if (fang && fang.art !== "raster") zeilen.push(fang.name);
  return zeilen;
}

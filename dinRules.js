// Feste Typografie-Regeln: deutsch nach DIN 5008, englisch nach üblicher englischer Satzpraxis.
// Sie laufen lokal ohne KI und liefern bei gleichem Text immer dasselbe Ergebnis.
// Regeln mit unsicheren Ausnahmen melden nur einen Hinweis.

// Alle Leerzeichen, die InDesign kennt: normal, geschützt, Geviert-Varianten, Achtelgeviert, Haarspatium, schmal geschützt.
const SPACE = "[ \\u00A0\\u2000-\\u200A\\u202F\\u205F]";
const NBSP = "\u00A0"; // geschütztes Leerzeichen: kein Zeilenumbruch an dieser Stelle
const NARROW_NBSP = "\u202F"; // schmales geschütztes Leerzeichen

const pad = (value) => String(value).padStart(2, "0");
const normalizeTime = (hours, minutes) => `${pad(hours)}:${minutes}`;

// Im Englischen stehen Prozent und Währungszeichen ohne Leerzeichen („25%“, „€45“).
const UNITS_EN = ["kg", "mg", "km", "cm", "mm", "m²", "m³", "ml", "kWh", "kW", "MB", "GB", "TB", "KB", "Hz", "°C", "°F", "EUR", "USD", "CHF", "GBP"];

const UNITS = ["%", "‰", "€", "£", "\\$", "°C", "°F", "kg", "mg", "km", "cm", "mm", "m²", "m³", "ml", "kWh", "kW", "MB", "GB", "TB", "KB", "Hz", "EUR", "USD", "CHF"];

const WEEKDAYS = "Mo|Di|Mi|Do|Fr|Sa|So";

const ABBREVIATIONS = [
  ["z", "B"], ["d", "h"], ["u", "a"], ["i", "d", "R"], ["o", "Ä"], ["o", "ä"], ["u", "ä"], ["u", "U"],
  ["z", "T"], ["s", "o"], ["s", "u"], ["i", "A"], ["i", "V"], ["v", "a"], ["z", "H"], ["u", "v", "m"],
  ["m", "E"], ["z", "Zt"],
];

// Ganze Zahl samt Tausender- und Dezimaltrennern, damit „25%“ nicht nur als „5%“ erfasst wird.
const NUMBER = "(?<![\\d.,])((?:\\d[\\d.,]*)?\\d)";

// Telefonregeln greifen nur mit einem Hinweis wie „Tel.“ kurz davor. Ohne ihn sind Zahlengruppen
// meist Kunden-, Konto- oder Artikelnummern.
const PHONE_CONTEXT = /(?:tel|telefon|fon|fax|mobil|handy|phone|ruf|durchwahl|☎|📞)[^\d]{0,12}$/i;
const PHONE_CONTEXT_WINDOW = 30;

const hasPhoneContext = (match) =>
  PHONE_CONTEXT.test(match.input.slice(Math.max(0, match.index - PHONE_CONTEXT_WINDOW), match.index));

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Jede Regel: id, hint (nur Hinweis?), pattern (global), fix(match) → Korrektur oder null, erklaerung,
// language ("de", "en" oder ohne Angabe = beide Sprachen; deutsche Regeln stehen in GERMAN_RULE_IDS).
// "original" ist immer der komplette Treffer, damit er exakt im Absatz vorkommt.
const RULES = [
  {
    id: "S4",
    hint: false,
    pattern: new RegExp(`\\bvon${SPACE}+(\\d{1,2}(?:[:.]\\d{2})?)${SPACE}*[-–]${SPACE}*(\\d{1,2}(?:[:.]\\d{2})?)`, "g"),
    fix: (m) => `von ${m[1]} bis ${m[2]}`,
    erklaerung: "DIN 5008: Steht „von“ davor, wird „bis“ ausgeschrieben statt eines Strichs.",
  },
  {
    id: "W1",
    hint: false,
    pattern: new RegExp(`(?<!\\p{L})(${WEEKDAYS})\\.?${SPACE}*[-–]${SPACE}*(${WEEKDAYS})\\.?(?!\\p{L})`, "gu"),
    fix: (m) => `${m[1]}.${NBSP}– ${m[2]}.`,
    erklaerung: "DIN 5008: Abgekürzte Wochentage mit Punkt, dazwischen ein Bis-Strich mit Leerzeichen (davor geschützt): Mo. – Fr.",
  },
  {
    id: "S2",
    hint: false,
    pattern: new RegExp(`(?<![\\d:.])(\\d{1,2})[:.](\\d{2})${SPACE}*[-–]${SPACE}*(\\d{1,2})[:.](\\d{2})(?![\\d])`, "g"),
    fix: (m) => `${normalizeTime(m[1], m[2])}${NBSP}– ${normalizeTime(m[3], m[4])}`,
    erklaerung: "DIN 5008: Bis-Strich als Halbgeviertstrich mit Leerzeichen (davor geschützt), Uhrzeiten zweistellig mit Doppelpunkt.",
  },
  {
    id: "S2en",
    language: "en",
    hint: false,
    pattern: new RegExp(`(?<![\\d:.])(\\d{1,2}):(\\d{2})${SPACE}*[-–]${SPACE}*(\\d{1,2}):(\\d{2})(?![\\d])`, "g"),
    fix: (m) => `${m[1]}:${m[2]}–${m[3]}:${m[4]}`,
    erklaerung: "Englische Typografie: Bis-Strich als Halbgeviertstrich ohne Leerzeichen (9:00–17:00).",
  },
  {
    id: "S2",
    hint: false,
    pattern: new RegExp(`(?<![\\d:.,])(\\d{1,2})${SPACE}*[-–]${SPACE}*(\\d{1,2})(${SPACE}+Uhr)`, "g"),
    fix: (m) => `${m[1]}${NBSP}– ${m[2]}${m[3]}`,
    erklaerung: "DIN 5008: Bis-Strich als Halbgeviertstrich mit Leerzeichen (davor geschützt).",
  },
  {
    id: "U1",
    hint: false,
    pattern: new RegExp(`(?<![\\d:.])(\\d{1,2})[:.](\\d{2})(?=${SPACE}*Uhr)`, "g"),
    fix: (m) => normalizeTime(m[1], m[2]),
    erklaerung: "DIN 5008: Uhrzeit mit zweistelligen Stunden und Minuten, getrennt durch Doppelpunkt.",
  },
  {
    id: "D1",
    hint: false,
    pattern: /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4})(?![\d])/g,
    fix: (m) => (Number(m[1]) <= 31 && Number(m[2]) <= 12 ? `${pad(m[1])}.${pad(m[2])}.${m[3]}` : null),
    erklaerung: "DIN 5008: Numerisches Datum mit zweistelligem Tag und Monat.",
  },
  {
    id: "D2",
    hint: true,
    pattern: /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{2})(?![\d.])/g,
    fix: (m) => (Number(m[1]) <= 31 && Number(m[2]) <= 12 ? `${pad(m[1])}.${pad(m[2])}.20${m[3]}` : null),
    erklaerung: "DIN 5008: Jahr vierstellig. Bitte prüfen, ob das Jahrhundert stimmt.",
  },
  {
    id: "E2",
    hint: false,
    pattern: new RegExp(`${NUMBER}${SPACE}+%(ig|ige|igem|igen|iger|iges)\\b`, "g"),
    fix: (m) => `${m[1]}%${m[2]}`,
    erklaerung: "DIN 5008: In Ableitungen wie „100%ig“ steht kein Leerzeichen vor dem Prozentzeichen.",
  },
  {
    id: "E1",
    hint: false,
    pattern: new RegExp(`${NUMBER}(${UNITS.join("|")})(?![\\p{L}\\d])`, "gu"),
    fix: (m) => `${m[1]}${NBSP}${m[2]}`,
    erklaerung: "DIN 5008: Zwischen Zahl und Einheit oder Zeichen steht ein geschütztes Leerzeichen.",
  },
  {
    id: "E1en",
    language: "en",
    hint: false,
    pattern: new RegExp(`${NUMBER}(${UNITS_EN.join("|")})(?![\\p{L}\\d])`, "gu"),
    fix: (m) => `${m[1]}${NBSP}${m[2]}`,
    erklaerung: "Englische Typografie: Zwischen Zahl und Maßeinheit steht ein (geschütztes) Leerzeichen (5 kg).",
  },
  {
    id: "E2en",
    language: "en",
    hint: false,
    pattern: new RegExp(`${NUMBER}${SPACE}+(%|‰)`, "g"),
    fix: (m) => `${m[1]}${m[2]}`,
    erklaerung: "Englische Typografie: Prozentzeichen ohne Leerzeichen (25%).",
  },
  {
    id: "E3",
    hint: false,
    pattern: new RegExp(`${NUMBER}${SPACE}+°(?![CF])`, "g"),
    fix: (m) => `${m[1]}°`,
    erklaerung: "Winkelgrade ohne Leerzeichen (90°), Temperaturen mit Leerzeichen (20 °C).",
  },
  {
    id: "E4",
    hint: false,
    pattern: /(§§?)(\d)/g,
    fix: (m) => `${m[1]}${NBSP}${m[2]}`,
    erklaerung: "Zwischen Paragrafenzeichen und Zahl steht ein geschütztes Leerzeichen.",
  },
  ...ABBREVIATIONS.map((parts) => ({
    id: "A1",
    hint: false,
    pattern: new RegExp(`(?<![\\p{L}])${parts.map(escapeRegex).join("\\.")}\\.`, "gu"),
    fix: () => `${parts.join(`.${NARROW_NBSP}`)}.`,
    erklaerung: "DIN 5008: Mehrteilige Abkürzungen mit Leerzeichen (hier ein schmales geschütztes Leerzeichen).",
  })),
  {
    id: "T2",
    hint: false,
    pattern: new RegExp(`\\+49${SPACE}*\\(0\\)${SPACE}*(\\d+)`, "g"),
    fix: (m) => `+49${NBSP}${m[1]}`,
    erklaerung: "DIN 5008: International entfällt die Null der Vorwahl, ohne Klammer.",
  },
  {
    id: "T1",
    hint: false,
    pattern: new RegExp(`(?<!\\d)(0[1-9]\\d{1,4})${SPACE}*\\/${SPACE}*(\\d{3,})`, "g"),
    fix: (m) => (hasPhoneContext(m) ? `${m[1]}${NBSP}${m[2]}` : null),
    erklaerung: "DIN 5008: Vorwahl und Rufnummer durch ein (geschütztes) Leerzeichen getrennt, ohne Schrägstrich.",
  },
  {
    id: "T1",
    hint: false,
    pattern: new RegExp(`\\((0[1-9]\\d{1,4})\\)${SPACE}*(\\d{3,})`, "g"),
    fix: (m) => (hasPhoneContext(m) ? `${m[1]}${NBSP}${m[2]}` : null),
    erklaerung: "DIN 5008: Vorwahl ohne Klammer, durch ein (geschütztes) Leerzeichen von der Rufnummer getrennt.",
  },
  {
    id: "T3",
    hint: true,
    pattern: /(?<![\d+]|\d )(0[1-9]\d{1,4} \d{3,}) (\d{1,4})(?![\d]|[.,]\d| \d)/g,
    fix: (m) => (hasPhoneContext(m) ? `${m[1]}-${m[2]}` : null),
    erklaerung: "DIN 5008: Eine Durchwahl wird mit Bindestrich angehängt. Bitte prüfen, ob es eine Durchwahl ist.",
  },
  {
    id: "S3",
    hint: true,
    pattern: /(?<![\d\/.,\-–])(\d{1,4})(?: ?[-–] ?|[-–])(\d{1,4})(?![\d\-–]|[.,]\d)/g,
    fix: (m) => `${m[1]}${NBSP}– ${m[2]}`,
    erklaerung: "DIN 5008: Bis-Strich als Halbgeviertstrich mit Leerzeichen (davor geschützt). Bitte prüfen, ob es keine Nummer (z. B. Durchwahl) ist.",
  },
  {
    id: "S3en",
    language: "en",
    hint: true,
    pattern: new RegExp(`(?<![\\d\\/.,\\-–])(\\d{1,4})${SPACE}?[-–]${SPACE}?(\\d{1,4})(?![\\d\\-–]|[.,]\\d)`, "g"),
    fix: (m) => `${m[1]}–${m[2]}`,
    erklaerung: "Englische Typografie: Bis-Strich als Halbgeviertstrich ohne Leerzeichen (10–12). Bitte prüfen, ob es keine Nummer ist.",
  },
  {
    id: "Q1",
    hint: false,
    pattern: /"([^"\r\n]{1,200})"/g,
    fix: (m) => `„${m[1]}“`,
    erklaerung: "Satzpraxis: Deutsche Anführungszeichen „…“.",
  },
  {
    id: "Q1",
    hint: false,
    pattern: /“([^“”„\r\n]{1,200})”/g,
    fix: (m) => `„${m[1]}“`,
    erklaerung: "Satzpraxis: Deutsche Anführungszeichen „…“ statt englischer “…”.",
  },
  {
    id: "Q0en",
    language: "en",
    hint: false,
    pattern: /"([^"\r\n]{1,200})"/g,
    fix: (m) => `“${m[1]}”`,
    erklaerung: "Englische Typografie: Typografische Anführungszeichen “…”.",
  },
  {
    id: "Q1en",
    language: "en",
    hint: false,
    pattern: /„([^„“”\r\n]{1,200})[“”]/g,
    fix: (m) => `“${m[1]}”`,
    erklaerung: "Englische Typografie: Englische Anführungszeichen “…” statt deutscher „…“.",
  },
  {
    id: "Q2",
    hint: false,
    pattern: /(\p{L}+)'(\p{L}+)/gu,
    fix: (m) => `${m[1]}’${m[2]}`,
    erklaerung: "Satzpraxis: Typografischer Apostroph ’ statt '.",
  },
  {
    id: "Q3",
    hint: false,
    pattern: /(\S*)\.\.\.(?!\.)/g,
    fix: (m) => `${m[1]}…`,
    erklaerung: "Satzpraxis: Auslassungspunkte als ein Zeichen (…).",
  },
  {
    id: "Q4",
    hint: true,
    pattern: new RegExp(`(\\d)${SPACE}*[xX]${SPACE}*(\\d)`, "g"),
    fix: (m) => `${m[1]}${NBSP}×${NBSP}${m[2]}`,
    erklaerung: "Satzpraxis: Malzeichen × statt x. Bitte prüfen, ob es kein Bestandteil einer Bezeichnung ist.",
  },
  {
    id: "S1",
    hint: false,
    pattern: /(\S+) - (\S+)/g,
    fix: (m) => `${m[1]}${NBSP}– ${m[2]}`,
    erklaerung: "DIN 5008: Gedankenstrich als Halbgeviertstrich (–) mit Leerzeichen, davor geschützt, damit keine Zeile mit dem Strich beginnt.",
  },
  {
    id: "S1en",
    language: "en",
    hint: false,
    pattern: /(\S+) - (\S+)/g,
    fix: (m) => `${m[1]}${NBSP}– ${m[2]}`,
    erklaerung: "Englische Typografie: Gedankenstrich statt Bindestrich, hier als Halbgeviertstrich mit Leerzeichen (davor geschützt).",
  },
  {
    id: "L1",
    hint: false,
    pattern: /(\S+) {2,}(\S+)/g,
    fix: (m) => `${m[1]} ${m[2]}`,
    erklaerung: "Kein doppeltes Leerzeichen.",
  },
  {
    id: "L2",
    hint: false,
    pattern: new RegExp(`(\\S+)${SPACE}+([,;:!?]|\\.(?!\\.))(?!\\d)`, "g"),
    fix: (m) => `${m[1]}${m[2]}`,
    erklaerung: "Kein Leerzeichen vor einem Satzzeichen.",
  },
  {
    id: "L3",
    hint: true,
    pattern: /(\p{Ll}{2,})([,;!?])(\p{L}{2,})/gu,
    fix: (m) => `${m[1]}${m[2]} ${m[3]}`,
    erklaerung: "Nach einem Satzzeichen folgt ein Leerzeichen. Bitte prüfen, ob es kein Fachbegriff oder Code ist.",
  },
];

// Diese Regeln gelten nur für deutschen Text (DIN 5008 und deutsche Anführungszeichen).
const GERMAN_RULE_IDS = new Set(["W1", "S4", "S2", "U1", "D1", "D2", "E2", "E1", "A1", "T1", "T2", "T3", "S3", "Q1", "S1"]);
for (const rule of RULES) {
  if (!rule.language && GERMAN_RULE_IDS.has(rule.id)) rule.language = "de";
}

const appliesTo = (rule, language) => !rule.language || rule.language === language;

const overlaps = (ranges, start, end) => ranges.some(([from, to]) => start < to && end > from);

// Prüft einen Absatz. Spätere Regeln überspringen Stellen, die eine frühere Regel schon gemeldet hat.
const checkParagraph = (entry) => {
  const findings = [];
  const covered = [];
  for (const rule of RULES) {
    if (!appliesTo(rule, entry.language || "de")) continue;
    rule.pattern.lastIndex = 0;
    for (const match of entry.text.matchAll(rule.pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      if (overlaps(covered, start, end)) continue;
      const korrektur = rule.fix(match);
      if (korrektur === null || korrektur === match[0]) continue;
      covered.push([start, end]);
      findings.push({
        id: entry.id,
        original: match[0],
        korrektur,
        typ: "Typografie",
        erklaerung: rule.erklaerung,
        hint: rule.hint,
        ruleId: rule.id,
      });
    }
  }
  return findings;
};

// ---------- Einheitlichkeit im ganzen Dokument (M1, M2) ----------

const DOTTED_DATE = /(?<![\d.])(\d{2})\.(\d{2})\.(\d{4})(?![\d])/g;
const ISO_DATE = /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])/g;
// Uhrzeiten am Ende einer Spanne („07:00 – 19:00 Uhr“) zählen nicht, sonst würde nur die halbe Spanne umgestellt.
const NOT_IN_RANGE = `(?<![\\d:.])(?<![-–]${SPACE}?)(?<!bis${SPACE})`;
const FULL_HOUR = new RegExp(`${NOT_IN_RANGE}(\\d{1,2})(${SPACE}+Uhr)`, "g");
const HOUR_MINUTES = new RegExp(`${NOT_IN_RANGE}(\\d{2}):00(${SPACE}+Uhr)`, "g");

const collectMatches = (entries, pattern) =>
  entries.flatMap((entry) => [...entry.text.matchAll(pattern)].map((match) => ({ entry, match })));

// Meldet die Schreibweise, die seltener vorkommt, als Hinweis mit Umwandlung in die häufigere.
const flagMinority = (groupA, groupB, toA, toB, erklaerung, ruleId) => {
  if (groupA.length === 0 || groupB.length === 0) return [];
  const [minority, convert] = groupA.length >= groupB.length ? [groupB, toA] : [groupA, toB];
  return minority.map(({ entry, match }) => ({
    id: entry.id,
    original: match[0],
    korrektur: convert(match),
    typ: "Typografie",
    erklaerung,
    hint: true,
    ruleId,
  }));
};

const checkConsistency = (entries) => [
  ...flagMinority(
    collectMatches(entries, DOTTED_DATE),
    collectMatches(entries, ISO_DATE),
    (m) => `${m[3]}.${m[2]}.${m[1]}`,
    (m) => `${m[3]}-${m[2]}-${m[1]}`,
    "Uneinheitliche Datumsformate im Dokument. Vorschlag: das überwiegend verwendete Format.",
    "M1"
  ),
  ...flagMinority(
    collectMatches(entries, FULL_HOUR),
    collectMatches(entries, HOUR_MINUTES),
    (m) => `${Number(m[1])}${m[2]}`,
    (m) => `${pad(m[1])}:00${m[2]}`,
    "Uneinheitliche Uhrzeitformate im Dokument (14 Uhr / 14:00 Uhr). Vorschlag: das überwiegend verwendete Format.",
    "M2"
  ),
];

// Die Einheitlichkeitsregeln (Datum mit Punkten, „Uhr“) betreffen nur deutsche Absätze.
const runDinRules = (entries) => [
  ...entries.flatMap(checkParagraph),
  ...checkConsistency(entries.filter((entry) => (entry.language || "de") === "de")),
];

module.exports = { runDinRules, RULES };

const { app, NothingEnum } = require("indesign");
const { cleanText } = require("./textCollector");

const FIND_OPTIONS = {
  caseSensitive: true,
  wholeWord: false,
  includeFootnotes: true,
  includeMasterPages: true,
  includeHiddenLayers: true,
  includeLockedLayersForFind: true,
  includeLockedStoriesForFind: true,
};

// "^" leitet in der InDesign-Textsuche Metazeichen ein (^p, ^t …).
const escapeFindText = (text) => text.replace(/\^/g, "^^");

const withFindSettings = (searchText, search) => {
  const options = app.findChangeTextOptions;
  const previous = {};
  for (const key of Object.keys(FIND_OPTIONS)) previous[key] = options[key];
  try {
    app.findTextPreferences = NothingEnum.NOTHING;
    Object.assign(options, FIND_OPTIONS);
    app.findTextPreferences.findWhat = escapeFindText(searchText);
    return search();
  } finally {
    app.findTextPreferences = NothingEnum.NOTHING;
    Object.assign(options, previous);
  }
};

const paragraphText = (match) => cleanText(match.paragraphs.item(0).contents);

const contextWords = (context) => String(context || "").split(/\s+/).filter((word) => word.length > 2);

// Anteil der Wörter aus dem gespeicherten Umfeld, die im Absatz des Treffers noch stehen.
const contextScore = (match, words) => {
  if (words.length === 0) return 0;
  const text = paragraphText(match);
  return words.filter((word) => text.includes(word)).length / words.length;
};

const MIN_CONTEXT_SCORE = 0.5;

const storyIdOf = (match) => {
  try {
    return match.parentStory.id;
  } catch {
    return null;
  }
};

// Steht derselbe Text mehrfach im Dokument (z. B. kopierte Seiten), zählt die Stelle, die beim Prüfen
// gemeldet wurde: gleicher Textabschnitt und am nächsten an der gemerkten Position.
const nearest = (matches, position) => {
  if (matches.length <= 1 || !position || typeof position.storyIndex !== "number") return matches[0] || null;
  const distance = (match) => {
    try {
      return Math.abs(match.index - position.storyIndex);
    } catch {
      return Infinity;
    }
  };
  return [...matches].sort((a, b) => distance(a) - distance(b))[0];
};

const inSameStory = (matches, position) => {
  if (!position || position.storyId === undefined || position.storyId === null) return matches;
  const same = matches.filter((match) => storyIdOf(match) === position.storyId);
  return same.length > 0 ? same : matches;
};

// Beste Treffer nach Umfeld. Nötig, wenn eine andere Korrektur im selben Satz das Umfeld schon verändert hat.
const bestByContext = (matches, context, position) => {
  const words = contextWords(context);
  const scored = matches.map((match) => ({ match, score: contextScore(match, words) }));
  const top = Math.max(0, ...scored.map((entry) => entry.score));
  if (top < MIN_CONTEXT_SCORE) return null;
  const best = scored.filter((entry) => entry.score === top).map((entry) => entry.match);
  if (best.length === 1) return best[0];
  return position && typeof position.storyIndex === "number" ? nearest(best, position) : null;
};

const findMatches = (doc, searchText) =>
  searchText ? Array.from(withFindSettings(searchText, () => doc.findText())) : [];

// Sucht die Stelle im ganzen Dokument und erkennt den richtigen Treffer am umgebenden Text und an der
// gemerkten Position. So funktioniert es auch auf einem anderen Rechner oder nachdem Text verschoben wurde.
const locateText = (doc, searchText, context, position) => {
  const matches = inSameStory(findMatches(doc, searchText), position);
  const exact = matches.filter((match) => paragraphText(match).includes(context));
  if (exact.length > 0) return nearest(exact, position);
  if (matches.length === 1) return matches[0];
  return bestByContext(matches, context, position);
};

// Zerlegt eine Korrektur in ihre einzelnen geänderten Wörter („Addresse oder per Email“ →
// „Adresse oder per E-Mail“ ergibt Addresse→Adresse und Email→E-Mail). Nur für Korrekturen,
// die Wort für Wort ersetzen; sonst eine leere Liste.
const changedWords = (original, korrektur) => {
  const before = original.split(/(\s+)/);
  const after = korrektur.split(/(\s+)/);
  if (before.length !== after.length) return [];
  const changes = [];
  for (let i = 0; i < before.length; i += 1) {
    if (before[i] === after[i]) continue;
    if (!before[i].trim() || !after[i].trim()) return [];
    changes.push({ original: before[i], korrektur: after[i] });
  }
  return changes.length > 1 || (changes.length === 1 && changes[0].original !== original) ? changes : [];
};

const showFinding = (doc, finding) => {
  const isApplied = finding.status === "applied";
  const match = isApplied
    ? locateText(doc, finding.korrektur, finding.contextAfter, finding)
    : locateText(doc, finding.original, finding.contextCore, finding);
  if (!match) {
    throw new Error("Die Stelle wurde nicht gefunden. Vermutlich wurde der Text inzwischen geändert.");
  }
  app.select(match);
  match.showText();
};

// Überschneiden sich zwei Funde (z. B. „Addresse“ und „Addresse oder per Email“), steht der Text des
// zweiten nach der ersten Korrektur nicht mehr wörtlich im Dokument. Dann werden nur die Wörter
// ersetzt, die noch falsch sind.
const applyRemainingWords = (doc, finding) => {
  let applied = 0;
  for (const change of changedWords(finding.original, finding.korrektur)) {
    const match = bestByContext(inSameStory(findMatches(doc, change.original), finding), finding.contextCore, finding);
    if (!match) continue;
    match.contents = change.korrektur;
    applied += 1;
  }
  return applied;
};

const isAlreadyCorrected = (doc, finding) =>
  Boolean(bestByContext(inSameStory(findMatches(doc, finding.korrektur), finding), finding.contextCore, finding));

const applyCorrection = (doc, finding) => {
  const match = locateText(doc, finding.original, finding.contextCore, finding);
  if (match) {
    match.contents = finding.korrektur;
    return;
  }
  if (applyRemainingWords(doc, finding) > 0) return;
  if (isAlreadyCorrected(doc, finding)) return;
  throw new Error(`„${finding.original}“ wurde nicht mehr gefunden. Vermutlich wurde der Text inzwischen geändert.`);
};

module.exports = { showFinding, applyCorrection };

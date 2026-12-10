// Persönliche Statistik über alle Dokumente. Sie liegt nur auf diesem Rechner (localStorage des Plugins)
// und ist nach dem Namen aus den Einstellungen getrennt, falls sich mehrere Personen einen Rechner teilen.

const STORAGE_KEY = "tplektor.profileStats";
const MAX_MISTAKES = 300;
const MAX_DOCUMENTS = 500;

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
};

const writeAll = (all) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ohne Speicher fehlt nur die Statistik, die Prüfung selbst läuft weiter.
  }
};

const emptyProfile = () => ({
  since: new Date().toISOString(),
  runs: 0,
  pagesChecked: 0,
  applied: 0,
  ignored: 0,
  byType: {},
  mistakes: {},
  documents: [],
});

const updateProfile = (user, change) => {
  const all = readAll();
  const profile = { ...emptyProfile(), ...(all[user] || {}) };
  change(profile);
  all[user] = profile;
  writeAll(all);
};

const rememberDocument = (profile, documentName) => {
  if (!documentName || profile.documents.includes(documentName)) return;
  profile.documents = [...profile.documents, documentName].slice(-MAX_DOCUMENTS);
};

// Bei sehr vielen verschiedenen Fehlern die seltensten verwerfen, damit der Speicher klein bleibt.
const pruneMistakes = (profile) => {
  const keys = Object.keys(profile.mistakes);
  if (keys.length <= MAX_MISTAKES) return;
  keys
    .sort((a, b) => profile.mistakes[a].count - profile.mistakes[b].count)
    .slice(0, keys.length - MAX_MISTAKES)
    .forEach((key) => delete profile.mistakes[key]);
};

const recordRun = (user, documentName, pagesChecked) =>
  updateProfile(user, (profile) => {
    profile.runs += 1;
    profile.pagesChecked += pagesChecked || 0;
    rememberDocument(profile, documentName);
  });

// Zählt eine Entscheidung. Wird eine übernommene Korrektur wieder geöffnet, zählt sie zurück.
const recordStatusChange = (user, documentName, finding, previousStatus, newStatus) =>
  updateProfile(user, (profile) => {
    const delta = (status) => (newStatus === status ? 1 : 0) - (previousStatus === status ? 1 : 0);
    const appliedDelta = delta("applied");
    profile.ignored = Math.max(0, profile.ignored + delta("ignored"));
    if (appliedDelta === 0) return;
    profile.applied = Math.max(0, profile.applied + appliedDelta);
    profile.byType[finding.typ] = Math.max(0, (profile.byType[finding.typ] || 0) + appliedDelta);
    const key = `${finding.original}\u0000${finding.korrektur}`;
    const mistake = profile.mistakes[key] || { original: finding.original, korrektur: finding.korrektur, typ: finding.typ, count: 0 };
    mistake.count = Math.max(0, mistake.count + appliedDelta);
    if (mistake.count === 0) delete profile.mistakes[key];
    else profile.mistakes[key] = mistake;
    if (appliedDelta > 0) rememberDocument(profile, documentName);
    pruneMistakes(profile);
  });

const recordIgnored = (user, count) =>
  updateProfile(user, (profile) => {
    profile.ignored += count;
  });

const loadProfile = (user) => {
  const profile = { ...emptyProfile(), ...(readAll()[user] || {}) };
  const byType = Object.entries(profile.byType)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([typ, count]) => ({ typ, count }));
  const topMistakes = Object.values(profile.mistakes)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
  const decided = profile.applied + profile.ignored;
  return {
    user,
    since: profile.since,
    runs: profile.runs,
    pagesChecked: profile.pagesChecked,
    applied: profile.applied,
    ignored: profile.ignored,
    documents: profile.documents.length,
    acceptanceRate: decided > 0 ? profile.applied / decided : null,
    byType,
    topType: byType[0] ? byType[0].typ : null,
    topMistakes,
  };
};

const resetProfile = (user) => {
  const all = readAll();
  delete all[user];
  writeAll(all);
};

module.exports = { recordRun, recordStatusChange, recordIgnored, loadProfile, resetProfile };

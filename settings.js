const { app } = require("indesign");
const { secureStorage } = require("uxp").storage;
const { CHECK_KEYS } = require("./checks");
const { DEFAULT_MODEL, DEFAULT_EFFORT, PREVIOUS_DEFAULT_MODEL, MODEL_DEFAULT_VERSION } = require("./models");
const { DEFAULT_LANGUAGE, isLanguage } = require("./languages");

const API_KEY_STORAGE_KEY = "openaiApiKey";
const PREFERENCES_STORAGE_KEY = "preferences";

const loadApiKey = async () => {
  try {
    const bytes = await secureStorage.getItem(API_KEY_STORAGE_KEY);
    return bytes ? String.fromCharCode(...bytes) : "";
  } catch {
    return "";
  }
};

// Alten Eintrag zuerst entfernen und danach zurücklesen: Nur so ist sicher, dass der neue Key
// wirklich gespeichert ist und nach einem Neustart nicht wieder der alte geladen wird.
const saveApiKey = async (apiKey) => {
  try {
    await secureStorage.removeItem(API_KEY_STORAGE_KEY);
  } catch {
    // Es gab noch keinen gespeicherten Key.
  }
  await secureStorage.setItem(API_KEY_STORAGE_KEY, apiKey);
  if ((await loadApiKey()) !== apiKey) {
    throw new Error("Der neue API-Key konnte nicht gespeichert werden. Bitte InDesign neu starten und erneut versuchen.");
  }
};

// Leerzeichen und Zeilenumbrüche aus dem Einfügen entfernen, sie gehören nie zum Key.
const cleanApiKey = (text) => String(text || "").replace(/\s+/g, "");

// Zeigt nur Anfang und Ende, damit man erkennt, welcher Key aktiv ist.
const maskApiKey = (apiKey) => (apiKey ? `${apiKey.slice(0, 3)}…${apiKey.slice(-4)}` : "keiner");

const inDesignUserName = () => {
  try {
    const name = app.userName;
    return name && !/unknown|unbekannt/i.test(name) ? name : "";
  } catch {
    return "";
  }
};

const loadPreferences = () => {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY)) || {};
  } catch {
    stored = {};
  }
  const keepsOldDefault = stored.model === PREVIOUS_DEFAULT_MODEL && stored.modelDefaultVersion !== MODEL_DEFAULT_VERSION;
  return {
    model: !stored.model || keepsOldDefault ? DEFAULT_MODEL : stored.model,
    modelDefaultVersion: MODEL_DEFAULT_VERSION,
    effort: stored.effort || DEFAULT_EFFORT,
    language: isLanguage(stored.language) ? stored.language : DEFAULT_LANGUAGE,
    userName: stored.userName || inDesignUserName(),
    checks: (stored.checks || ["orthography"]).filter((key) => CHECK_KEYS.includes(key)),
    functionsCollapsed: Boolean(stored.functionsCollapsed),
    dictionaryCategory: stored.dictionaryCategory || "allgemein",
    saveRunLogs: stored.saveRunLogs === true,
    onlySelection: stored.onlySelection === true,
    colors: stored.colors || null,
  };
};

const savePreferences = (changes) => {
  const merged = { ...loadPreferences(), ...changes };
  localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(merged));
  return merged;
};

module.exports = { loadApiKey, saveApiKey, cleanApiKey, maskApiKey, loadPreferences, savePreferences };

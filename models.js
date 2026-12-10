// Preise in US-Dollar pro 1 Mio. Tokens laut OpenAI (Stand Dezember 2026). Ohne Preis wird keine Kostenschätzung angezeigt.
// Die ersten vier stehen zur Auswahl. Die übrigen kennt das Plugin nur für die Kostenschätzung
// (z. B. ältere Prüfungen oder als „Anderes Modell“ eingetragen).
const MODEL_OPTIONS = [
  {
    id: "gpt-6.1-terra",
    label: "GPT-6.1 Terra",
    hint: "Empfohlen · im Vergleich am treffsichersten · 1 $ / 5 $",
    price: { input: 1, output: 5 },
  },
  {
    id: "gpt-6-luna",
    label: "GPT-6 Luna",
    hint: "Am günstigsten · übersieht eher etwas · 0,10 $ / 0,50 $",
    price: { input: 0.1, output: 0.5 },
  },
  {
    id: "gpt-6.2-sol",
    label: "GPT-6.2 Sol",
    hint: "Genaueste EmpCo-Vorschläge · teurer · 2 $ / 10 $",
    price: { input: 2, output: 10 },
  },
  {
    id: "gpt-5.4-mini",
    label: "GPT-5.4 mini",
    hint: "Früherer Standard · 0,75 $ / 4,50 $",
    price: { input: 0.75, output: 4.5 },
  },
];

// Früherer Standard. Wer ihn nie bewusst neu gewählt hat, wechselt einmalig auf den neuen Standard.
const PREVIOUS_DEFAULT_MODEL = "gpt-5.4-mini";
const MODEL_DEFAULT_VERSION = 2;

const PRICE_ONLY_MODELS = [
  { id: "gpt-5.4-nano", price: { input: 0.2, output: 1.25 } },
  { id: "gpt-5.4", price: { input: 2.5, output: 15 } },
  { id: "gpt-6.2-astra", price: { input: 8, output: 40 } },
];

const EFFORT_OPTIONS = [
  { id: "low", label: "Schnell", hint: "Für die meisten Dokumente ausreichend" },
  { id: "medium", label: "Gründlich", hint: "Findet mehr, dauert länger und kostet mehr" },
];

const DEFAULT_MODEL = MODEL_OPTIONS[0].id;
const DEFAULT_EFFORT = EFFORT_OPTIONS[0].id;

const estimateCostUsd = (model, usage) => {
  const option = [...MODEL_OPTIONS, ...PRICE_ONLY_MODELS].find((candidate) => candidate.id === model);
  if (!option || !option.price) return null;
  return (usage.input * option.price.input + usage.output * option.price.output) / 1e6;
};

module.exports = {
  MODEL_OPTIONS,
  EFFORT_OPTIONS,
  DEFAULT_MODEL,
  DEFAULT_EFFORT,
  PREVIOUS_DEFAULT_MODEL,
  MODEL_DEFAULT_VERSION,
  estimateCostUsd,
};

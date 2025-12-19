// Zentrale App-State (keine DOM-Abhängigkeiten)
export const state = {
  players: Array.from({ length: 10 }, () => ({
    name: "",
    score: null,
    avg: null,
    matches: 0,
  })),
  activeIndex: 0,

  startScore: null,

  // Eingabe-Status (nur für den aktiven Spieler)
  dartsInTurn: 0,
  selectedMultiplier: 1,

  // Turn-IDs (für Visit/BestVisit/Bust-Logik)
  turnCounter: 0,
  currentTurnId: null,
  turnStartScore: null,

  // Anzeige: „Letzte Aufnahme“ (egal ob gerade geworfen wird oder via Zurück/Next angezeigt)
  view: {
    throws: [],       // ["T20 (60)", ...]
    sum: null,        // number | null
    lastLabel: "—",   // "D20 (40)" oder "BUST (140)"
  },

  // internes Log (wird für Averages + Best Visit + Anzeige der letzten Würfe genutzt)
  // entry: { ts, name, oldScore, points(number|null), newScore, mult, field, turnId, throwStr, kind, bustSum? }
  log: [],
  gameLogStartIndex: 0, // Startposition im Log für aktuelles Spiel
  dayBoundaryIndex: 0,  // Grenze für „heute“
};

export function activePlayer() {
  return state.players[state.activeIndex];
}

export function hasAnyPlayer() {
  return state.players.some(p => (p.name || "").trim() !== "");
}

export function ensureActiveValid() {
  if (!activePlayer().name) {
    const idx = state.players.findIndex(p => !!p.name);
    state.activeIndex = idx >= 0 ? idx : 0;
  }
}

export function multLabel(m) {
  if (m === 2) return "D";
  if (m === 3) return "T";
  return "S";
}

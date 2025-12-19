// Scoring-Logik (keine DOM-Abhängigkeiten)
import { state, activePlayer, ensureActiveValid, hasAnyPlayer, multLabel } from "./state.js";
import { logAppend, voidTurnPoints, sumTurnPoints, computeLiveAverages, getLastVisitForPlayer, undoLastTurnInCurrentGame } from "./logstats.js";

export function setup() {
  state.dayBoundaryIndex = state.log.length;
  updateViewFromLastVisit();
  return "Setup fertig. Namen eintragen, dann Neues Spiel 301/501.";
}

export function startNewGame(startScore, playerNames) {
  for (let i = 0; i < state.players.length; i++) {
    state.players[i].name = (playerNames[i] || "").trim();
  }
  if (!hasAnyPlayer()) return "Bitte erst Spielernamen eintragen.";

  state.startScore = startScore;
  state.gameLogStartIndex = state.log.length;

  state.players.forEach(p => {
    if (p.name) { p.score = startScore; p.avg = null; }
    else { p.score = null; p.avg = null; }
  });

  state.dartsInTurn = 0;
  state.selectedMultiplier = 1;
  state.currentTurnId = null;
  state.turnStartScore = null;

  state.view = { throws: [], sum: null, lastLabel: "—" };

  const first = state.players.findIndex(p => !!p.name);
  state.activeIndex = first >= 0 ? first : 0;

  updateViewFromLastVisit();
  return `Neues Spiel ${startScore} gestartet.`;
}

export function resetAbend(playerNames) {
  for (let i = 0; i < state.players.length; i++) {
    state.players[i].name = (playerNames[i] || "").trim();
  }

  state.players.forEach(p => {
    p.score = null;
    p.avg = null;
    p.matches = 0;
  });

  state.startScore = null;
  state.dartsInTurn = 0;
  state.selectedMultiplier = 1;
  state.turnCounter = 0;
  state.currentTurnId = null;
  state.turnStartScore = null;

  state.view = { throws: [], sum: null, lastLabel: "—" };

  state.dayBoundaryIndex = state.log.length;

  state.activeIndex = 0;
  ensureActiveValid();
  updateViewFromLastVisit();

  return "Reset Abend: Scoring zurückgesetzt. 'Heute' startet ab jetzt.";
}

export function setActiveIndex(idx) {
  if (idx < 0 || idx >= state.players.length) return;
  if (!state.players[idx].name) return;

  state.activeIndex = idx;

  state.dartsInTurn = 0;
  state.selectedMultiplier = 1;
  state.currentTurnId = null;
  state.turnStartScore = null;

  updateViewFromLastVisit();
}

export function nextPlayer() {
  if (!hasAnyPlayer()) return "Keine Spieler eingetragen.";
  let i = state.activeIndex;
  for (let step = 0; step < state.players.length; step++) {
    i = (i + 1) % state.players.length;
    if (state.players[i].name) { setActiveIndex(i); return null; }
  }
  return "Keine Spieler gefunden.";
}

export function prevPlayer() {
  if (!hasAnyPlayer()) return "Keine Spieler eingetragen.";
  let i = state.activeIndex;
  for (let step = 0; step < state.players.length; step++) {
    i = (i - 1 + state.players.length) % state.players.length;
    if (state.players[i].name) {
      setActiveIndex(i);

      // Korrektur-Workflow: letzte Aufnahme des (nun aktiven) Spielers zurücknehmen,
      // damit man die Aufnahme neu/korrekt eingeben kann.
      const p = activePlayer();
      const res = undoLastTurnInCurrentGame(p.name);
      if (res.ok) {
        p.score = res.turnStartScore;
        state.dartsInTurn = 0;
        state.selectedMultiplier = 1;
        state.currentTurnId = null;
        state.turnStartScore = null;
        state.view = { throws: [], sum: null, lastLabel: "—" };
        computeLiveAverages();
        return res.msg;
      }
      return res.msg; // z.B. keine Aufnahme gefunden / Checkout-Undo nicht unterstützt
    }
  }
  return "Keine Spieler gefunden.";
}

export function setMultiplier(m) {
  state.selectedMultiplier = m;
}

export function toggleMultiplier(m) {
  state.selectedMultiplier = (state.selectedMultiplier === m ? 1 : m);
}

export function takeThrow(field) {
  ensureActiveValid();
  const p = activePlayer();

  if (!p.name) return { msg: "Kein aktiver Spieler (Name fehlt)." };
  if (typeof p.score !== "number") return { msg: "Kein Score gesetzt. Starte ein neues Spiel (301/501)." };

  const mult = state.selectedMultiplier || 1;

  if (![1,2,3].includes(mult)) return { msg: "Multiplikator ungültig." };
  if (field !== 0 && ((field < 1 || field > 20) && field !== 25)) return { msg: "Feld ungültig." };
  if (field === 25 && mult === 3) return { msg: "Triple Bull gibt es nicht (nur 25 oder 50)." };

  if (state.dartsInTurn === 0) {
    state.turnCounter += 1;
    state.currentTurnId = state.turnCounter;
    state.turnStartScore = p.score;
  }

  const points = mult * field;
  const oldScore = p.score;
  const newScore = oldScore - points;

  const prefix = multLabel(mult);
  const throwStr = `${prefix}${field} (${points})`;

  if (state.dartsInTurn === 0) {
    state.view.throws = [throwStr];
    state.view.sum = points;
  } else {
    state.view.throws = [...state.view.throws, throwStr];
    state.view.sum = (state.view.sum ?? 0) + points;
  }
  state.view.lastLabel = throwStr;

  const isBust = (newScore < 0 || newScore === 1 || (newScore === 0 && mult !== 2)); // Double-Out

  if (isBust) {
    const priorSum = sumTurnPoints(p.name, state.currentTurnId);
    const bustSum = priorSum + points;

    if (state.dartsInTurn > 0) voidTurnPoints(p.name, state.currentTurnId);

    logAppend({
      ts: Date.now(),
      name: p.name,
      oldScore: state.turnStartScore,
      points: null,
      newScore: state.turnStartScore,
      mult,
      field,
      turnId: state.currentTurnId,
      throwStr,
      kind: "bust",
      bustSum,
    });

    p.score = state.turnStartScore;

    state.view.lastLabel = `BUST (${bustSum})`;
    state.view.sum = bustSum;

    state.dartsInTurn = 0;
    state.selectedMultiplier = 1;
    state.currentTurnId = null;
    state.turnStartScore = null;

    computeLiveAverages();

    return { msg: `BUST: Zug ungültig (${bustSum}).`, next: true };
  }

  logAppend({
    ts: Date.now(),
    name: p.name,
    oldScore,
    points,
    newScore,
    mult,
    field,
    turnId: state.currentTurnId,
    throwStr,
    kind: "throw",
  });

  p.score = newScore;

  if (newScore === 0) {
    p.matches = (p.matches || 0) + 1;

    computeLiveAverages();
    newLegSameStart();

    return { msg: `Checkout! ${p.name} gewinnt das Leg.`, next: false };
  }

  state.dartsInTurn += 1;
  state.selectedMultiplier = 1;

  computeLiveAverages();

  if (state.dartsInTurn >= 3) {
    state.dartsInTurn = 0;
    state.currentTurnId = null;
    state.turnStartScore = null;

    return { msg: null, next: true };
  }

  return { msg: null, next: false };
}

function newLegSameStart() {
  if (!state.startScore) return;

  state.players.forEach(p => {
    if (p.name) { p.score = state.startScore; p.avg = null; }
    else { p.score = null; p.avg = null; }
  });

  state.dartsInTurn = 0;
  state.selectedMultiplier = 1;
  state.currentTurnId = null;
  state.turnStartScore = null;

  state.view = { throws: [], sum: null, lastLabel: "—" };

  const first = state.players.findIndex(p => !!p.name);
  state.activeIndex = first >= 0 ? first : 0;

  updateViewFromLastVisit();
}

export function updateViewFromLastVisit() {
  const p = activePlayer();
  if (!p?.name) {
    state.view = { throws: [], sum: null, lastLabel: "—" };
    return;
  }
  const last = getLastVisitForPlayer(p.name);
  state.view = {
    throws: last.throws || [],
    sum: last.sum ?? null,
    lastLabel: last.lastLabel || "—",
  };
}

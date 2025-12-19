// Log / Stats (Averages, BestVisitToday, letzte Aufnahme für Anzeige)
import { state } from "./state.js";

export function logAppend(entry) {
  state.log.push(entry);
}

export function undoLastTurnInCurrentGame(playerName) {
  const start = state.gameLogStartIndex ?? 0;

  // letzte TurnId des Spielers im aktuellen Spiel finden
  let lastTurnId = null;
  for (let i = state.log.length - 1; i >= start; i--) {
    const e = state.log[i];
    if (e?.name === playerName) {
      lastTurnId = e.turnId;
      break;
    }
  }
  if (lastTurnId == null) {
    return { ok: false, msg: "Keine Aufnahme zum Zurücknehmen gefunden." };
  }

  // Einträge dieser TurnId sammeln (in Chronologie) + Startscore merken
  let turnStartScore = null;
  let hasCheckout = false;
  let foundAny = false;

  for (let i = start; i < state.log.length; i++) {
    const e = state.log[i];
    if (e?.name === playerName && e?.turnId === lastTurnId) {
      foundAny = true;
      if (turnStartScore == null && typeof e.oldScore === "number") {
        turnStartScore = e.oldScore;
      }
      if (e.newScore === 0) hasCheckout = true;
    }
  }

  if (!foundAny) {
    return { ok: false, msg: "Keine Aufnahme zum Zurücknehmen gefunden." };
  }
  if (hasCheckout) {
    // Checkout triggert ein neues Leg und setzt alle Scores zurück -> dafür bräuchten wir mehr Snapshot-State
    return { ok: false, msg: "Undo nach Checkout/Leg wird aktuell nicht unterstützt." };
  }
  if (turnStartScore == null) {
    return { ok: false, msg: "Undo nicht möglich (Startscore der Aufnahme unbekannt)." };
  }

  // Turn-Einträge aus dem Log löschen (nur im aktuellen Spielbereich)
  const newLog = [];
  for (let i = 0; i < state.log.length; i++) {
    const e = state.log[i];
    if (i >= start && e?.name === playerName && e?.turnId === lastTurnId) continue;
    newLog.push(e);
  }
  state.log = newLog;

  return { ok: true, msg: `Letzte Aufnahme von ${playerName} zurückgenommen.`, turnStartScore };
}

export function voidTurnPoints(playerName, turnId) {
  // Punkte auf null setzen (für Average), aber throwStr behalten (für Anzeige)
  for (const e of state.log) {
    if (e.name === playerName && e.turnId === turnId) {
      e.points = null;
    }
  }
}

export function sumTurnPoints(playerName, turnId) {
  let s = 0;
  for (const e of state.log) {
    if (e.name === playerName && e.turnId === turnId && typeof e.points === "number") {
      s += e.points;
    }
  }
  return s;
}

export function computeLiveAverages() {
  const start = state.gameLogStartIndex ?? 0;
  const slice = state.log.slice(start);

  const byPlayer = new Map();
  for (const p of state.players) {
    if (p.name) byPlayer.set(p.name, { throws: 0, points: 0 });
  }

  for (const e of slice) {
    if (typeof e.points === "number") {
      const agg = byPlayer.get(e.name);
      if (agg) {
        agg.throws += 1;
        agg.points += e.points;
      }
    }
  }

  for (const p of state.players) {
    if (!p.name) continue;
    const agg = byPlayer.get(p.name);
    p.avg = (agg && agg.throws > 0) ? (agg.points / agg.throws) : null;
  }
}

export function bestVisitToday(playerName) {
  const start = state.dayBoundaryIndex ?? 0;
  const slice = state.log.slice(start);

  const sums = new Map(); // turnId -> sum
  for (const e of slice) {
    if (e.name !== playerName) continue;
    if (typeof e.points !== "number") continue;
    const prev = sums.get(e.turnId) ?? 0;
    sums.set(e.turnId, prev + Math.max(0, Math.min(60, e.points)));
  }

  let best = 0;
  for (const v of sums.values()) best = Math.max(best, Math.min(180, v));
  return best;
}

export function getLastVisitForPlayer(playerName) {
  // Letzte TurnId des Spielers im aktuellen Spiel ermitteln
  const start = state.gameLogStartIndex ?? 0;
  const slice = state.log.slice(start);

  let lastTurnId = null;
  for (let i = slice.length - 1; i >= 0; i--) {
    const e = slice[i];
    if (e.name === playerName) {
      lastTurnId = e.turnId;
      break;
    }
  }
  if (lastTurnId == null) {
    return { throws: [], sum: null, lastLabel: "—" };
  }

  const entries = slice.filter(e => e.name === playerName && e.turnId === lastTurnId);

  const throws = [];
  let sum = 0;
  let hasSum = false;
  let lastLabel = "—";

  for (const e of entries) {
    if (e.throwStr) throws.push(e.throwStr);

    if (e.kind === "bust") {
      lastLabel = `BUST (${e.bustSum ?? "?"})`;
      sum = e.bustSum ?? sum;
      hasSum = true;
    } else if (typeof e.points === "number") {
      sum += e.points;
      hasSum = true;
      lastLabel = e.throwStr || lastLabel;
    } else {
      if (e.throwStr) lastLabel = e.throwStr;
    }
  }

  return {
    throws,
    sum: hasSum ? Math.min(180, Math.max(0, sum)) : null,
    lastLabel,
  };
}

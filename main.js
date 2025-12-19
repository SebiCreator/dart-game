// Entry point (bindet UI <-> Logik)
import { state, ensureActiveValid } from "./state.js";
import { initUI, renderAll, toast, readPlayerNamesFromInputs } from "./ui.js";
import {
  setup,
  startNewGame,
  resetAbend,
  nextPlayer,
  prevPlayer,
  setMultiplier,
  toggleMultiplier,
  takeThrow,
  setActiveIndex,
  updateViewFromLastVisit,
} from "./scoring.js";

function getNamesSnapshot() {
  readPlayerNamesFromInputs();
  return state.players.map(p => p.name || "");
}

function refresh() {
  ensureActiveValid();
  renderAll();
}

initUI({
  onSetup: () => { toast(setup()); refresh(); },
  onNewGame: (score) => { const msg = startNewGame(score, getNamesSnapshot()); toast(msg); refresh(); },
  onReset: () => { const msg = resetAbend(getNamesSnapshot()); toast(msg); refresh(); },
  onNext: () => { const msg = nextPlayer(); if (msg) toast(msg); updateViewFromLastVisit(); refresh(); },
  onPrev: () => { const msg = prevPlayer(); if (msg) toast(msg); updateViewFromLastVisit(); refresh(); },
  onSetMultiplier: (m) => { setMultiplier(m); refresh(); },
  onToggleMultiplier: (m) => { toggleMultiplier(m); refresh(); },
  onField: (field) => {
    const res = takeThrow(field);
    if (res?.msg) toast(res.msg);
    if (res?.next) {
      const msg = nextPlayer();
      if (msg) toast(msg);
      updateViewFromLastVisit();
    }
    refresh();
  },
});

document.addEventListener("ui:setActive", (ev) => {
  const idx = ev?.detail?.idx;
  if (typeof idx === "number") {
    setActiveIndex(idx);
    updateViewFromLastVisit();
    toast(`Aktiv: ${state.players[idx].name}`);
    refresh();
  }
});

refresh();
toast("Bereit. Namen eintragen, dann Spiel starten.");

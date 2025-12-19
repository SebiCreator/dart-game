// UI Rendering + Event-Bindings
import { state, multLabel } from "./state.js";
import { getCheckoutSuggestion } from "./checkout.js";
import { bestVisitToday } from "./logstats.js";

const el = {};
const $ = (sel) => document.querySelector(sel);

export function initUI(handlers) {
  el.toast = $("#toast");
  el.playersTbody = $("#playersTable tbody");
  el.lbTbody = $("#lbTable tbody");

  el.startScoreLbl = $("#startScoreLbl");
  el.activeNameLbl = $("#activeNameLbl");
  el.dartsLbl = $("#dartsLbl");
  el.multLbl = $("#multLbl");
  el.lastThrowLbl = $("#lastThrowLbl");
  el.turnThrowsLbl = $("#turnThrowsLbl");
  el.turnSumLbl = $("#turnSumLbl");
  el.co1 = $("#co1"); el.co2 = $("#co2"); el.co3 = $("#co3");

  $("#btnSetup").addEventListener("click", handlers.onSetup);
  $("#btn301").addEventListener("click", () => handlers.onNewGame(301));
  $("#btn501").addEventListener("click", () => handlers.onNewGame(501));
  $("#btnNext").addEventListener("click", handlers.onNext);
  $("#btnPrev").addEventListener("click", handlers.onPrev);
  $("#btnReset").addEventListener("click", handlers.onReset);

  $("#mSingle").addEventListener("click", () => handlers.onSetMultiplier(1));
  $("#mDouble").addEventListener("click", () => handlers.onToggleMultiplier(2));
  $("#mTriple").addEventListener("click", () => handlers.onToggleMultiplier(3));

  buildFieldButtons(handlers.onField);
}

export function toast(msg, ms = 2200) {
  if (!el.toast) return;
  el.toast.textContent = msg;
  el.toast.classList.add("show");
  clearTimeout(el.toast._t);
  el.toast._t = setTimeout(() => el.toast.classList.remove("show"), ms);
}

export function readPlayerNamesFromInputs() {
  const rows = Array.from(el.playersTbody.querySelectorAll("tr"));
  rows.forEach((tr, idx) => {
    const input = tr.querySelector("input");
    state.players[idx].name = (input?.value || "").trim();
  });
}

export function renderAll() {
  renderPlayersTable();
  renderTurnBox();
  renderLeaderboard();
  renderMultiplierButtons();
}

function renderPlayersTable() {
  el.playersTbody.innerHTML = "";

  state.players.forEach((p, idx) => {
    const tr = document.createElement("tr");
    if (idx === state.activeIndex && p.name) tr.classList.add("active");

    const tdName = document.createElement("td");
    const input = document.createElement("input");
    input.type = "text";
    input.value = p.name;
    input.placeholder = `Spieler ${idx + 1}`;
    input.addEventListener("change", () => {
      state.players[idx].name = (input.value || "").trim();
    });
    tdName.appendChild(input);

    tr.addEventListener("click", (ev) => {
      if (ev.target && ev.target.tagName === "INPUT") return;
      if (!state.players[idx].name) {
        toast("Dieser Slot hat keinen Namen.");
        return;
      }
      document.dispatchEvent(new CustomEvent("ui:setActive", { detail: { idx } }));
    });

    const tdScore = document.createElement("td");
    tdScore.className = "mono";
    tdScore.textContent = (typeof p.score === "number") ? String(p.score) : "—";

    const tdAvg = document.createElement("td");
    tdAvg.className = "mono";
    tdAvg.textContent = fmtAvg(p.avg);

    const tdMatches = document.createElement("td");
    tdMatches.className = "mono";
    tdMatches.textContent = String(p.matches || 0);

    tr.append(tdName, tdScore, tdAvg, tdMatches);
    el.playersTbody.appendChild(tr);
  });
}

function renderTurnBox() {
  const p = state.players[state.activeIndex];

  el.startScoreLbl.textContent = state.startScore ? String(state.startScore) : "—";
  el.activeNameLbl.textContent = p?.name ? p.name : "—";

  el.dartsLbl.textContent = String(state.dartsInTurn);
  el.multLbl.textContent = multLabel(state.selectedMultiplier);

  el.turnThrowsLbl.textContent = state.view.throws.length ? state.view.throws.join(" · ") : "—";
  el.turnSumLbl.textContent = `Summe: ${state.view.sum == null ? "—" : state.view.sum}`;
  el.lastThrowLbl.textContent = state.view.lastLabel || "—";

  renderCheckout();
}

function renderCheckout() {
  const p = state.players[state.activeIndex];
  const s = (typeof p?.score === "number") ? p.score : null;

  if (s == null) {
    el.co1.textContent = "—"; el.co2.textContent = "—"; el.co3.textContent = "—";
    return;
  }

  const dartsLeft = 3 - state.dartsInTurn;
  const sugg = getCheckoutSuggestion(s, dartsLeft);
  const parts = sugg ? sugg.split(" ") : [];
  el.co1.textContent = parts[0] || "—";
  el.co2.textContent = parts[1] || "—";
  el.co3.textContent = parts[2] || "—";
}

function renderLeaderboard() {
  el.lbTbody.innerHTML = "";

  const list = state.players
    .filter(p => p.name && typeof p.score === "number")
    .map(p => ({
      name: p.name,
      score: p.score,
      best: bestVisitToday(p.name),
      matches: p.matches || 0,
    }))
    .sort((a, b) => a.score - b.score);

  if (list.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 5;
    td.className = "muted";
    td.style.padding = "14px 10px";
    td.textContent = "Noch keine Daten. Namen eintragen und Spiel starten.";
    tr.appendChild(td);
    el.lbTbody.appendChild(tr);
    return;
  }

  list.forEach((x, i) => {
    const tr = document.createElement("tr");
    tr.append(
      tdMono(String(i + 1)),
      tdText(x.name),
      tdMono(String(x.score)),
      tdMono(String(x.best)),
      tdMono(String(x.matches)),
    );
    el.lbTbody.appendChild(tr);
  });
}

function buildFieldButtons(onField) {
  const host = $("#fields");
  host.innerHTML = "";
  const values = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,25];
  for (const v of values) {
    const btn = document.createElement("button");
    btn.textContent = (v === 25) ? "Bull 25" : String(v);
    btn.addEventListener("click", () => onField(v));
    host.appendChild(btn);
  }
}

function renderMultiplierButtons() {
  const m = state.selectedMultiplier;
  $("#mSingle").classList.toggle("primary", m === 1);
  $("#mDouble").classList.toggle("primary", m === 2);
  $("#mTriple").classList.toggle("primary", m === 3);
  el.multLbl.textContent = multLabel(m);
}

function fmtAvg(v) {
  if (v == null || Number.isNaN(v)) return "—";
  return (Math.round(v * 100) / 100).toFixed(2);
}

function tdMono(txt) {
  const td = document.createElement("td");
  td.className = "mono";
  td.textContent = txt;
  return td;
}
function tdText(txt) {
  const td = document.createElement("td");
  td.textContent = txt;
  return td;
}

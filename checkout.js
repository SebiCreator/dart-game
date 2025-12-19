// Checkout / Setup Vorschläge (Double-Out)
export function getCheckoutSuggestion(score, dartsLeft) {
  if (score < 2) return "";
  if (dartsLeft < 1) return "";
  dartsLeft = Math.min(3, Math.max(1, dartsLeft));

  if (score <= 170) {
    const combo = findFinish(score, dartsLeft);
    if (combo) return combo;
  }
  return setupShot(score);
}

function findFinish(score, maxDarts) {
  maxDarts = Math.min(3, Math.max(1, maxDarts));

  // letzter Dart muss Double oder Bull sein
  const last = [];
  for (let n = 20; n >= 1; n--) last.push({ v: 2 * n, l: `D${n}` });
  last.push({ v: 50, l: "Bull" });

  // erste/zweite Darts: T/D/S + S25
  const first = [];
  for (let n = 20; n >= 1; n--) first.push({ v: 3 * n, l: `T${n}` });
  for (let n = 20; n >= 1; n--) first.push({ v: 2 * n, l: `D${n}` });
  for (let n = 20; n >= 1; n--) first.push({ v: n,   l: `S${n}` });
  first.push({ v: 25, l: "S25" });

  if (maxDarts >= 1) {
    for (const d of last) if (d.v === score) return d.l;
  }
  if (maxDarts >= 2) {
    for (const a of first) {
      for (const b of last) {
        if (a.v + b.v === score) return `${a.l} ${b.l}`;
      }
    }
  }
  if (maxDarts >= 3) {
    for (const a of first) {
      for (const b of first) {
        for (const c of last) {
          if (a.v + b.v + c.v === score) return `${a.l} ${b.l} ${c.l}`;
        }
      }
    }
  }
  return "";
}

function setupShot(score) {
  if (score <= 40 && score % 2 === 0) return `D${score / 2}`;

  if (score > 32 && score <= 60) {
    const v = score - 32;
    if (v >= 1 && v <= 20) return `S${v} D16`;
  }
  if (score > 40 && score <= 80) {
    const v = score - 40;
    if (v >= 1 && v <= 20) return `S${v} D20`;
  }
  return "T20";
}

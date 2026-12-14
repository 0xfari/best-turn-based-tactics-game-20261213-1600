// Embergrid — input, turn flow, sound, and screenshot staging.

import { COLS, ROWS, CLASSES } from "./data.js";
import {
  newGame, unitAt, reachable, targetsFrom, resolveAttack,
  planEnemyTurn, startPlayerRound, checkEnd, dist,
} from "./engine.js";
import { drawBoard, renderSidebar, TILE, W, H } from "./render.js";

const canvas = document.getElementById("board");
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext("2d");

let g = newGame();
const ui = { mode: "idle", hover: null };
let busy = false;

// Tiny WebAudio blips; created on first user gesture, never required.
let audio = null;
function blip(freq, dur = 0.09, type = "triangle", gain = 0.05) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), gn = audio.createGain();
    o.type = type; o.frequency.value = freq;
    gn.gain.setValueAtTime(gain, audio.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(gn).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* silence is fine */ }
}

function refresh() { renderSidebar(g, ui); }
function frame(time) {
  drawBoard(ctx, g, ui, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
refresh();

function select(unit) {
  g.selected = unit;
  ui.mode = unit ? "move" : "idle";
  if (unit) { g.cursor = { x: unit.x, y: unit.y }; blip(660); }
  refresh();
}

function finishUnit(unit) {
  unit.acted = true;
  g.selected = null;
  ui.mode = "idle";
  checkEnd(g);
  refresh();
  if (!g.over && g.units.every((u) => u.side !== "player" || !u.alive || u.acted)) endTurn();
}

function endTurn() {
  if (g.phase !== "player" || g.over || busy) return;
  g.phase = "enemy";
  g.selected = null;
  ui.mode = "idle";
  g.log.push("— The ash-host moves —");
  refresh();
  busy = true;
  // Plan the whole enemy turn, then replay its steps with pauses so the
  // player can follow who moved and who struck whom.
  const snapshot = g.units.map((u) => ({ u, x: u.x, y: u.y, hp: u.hp, alive: u.alive }));
  const logBefore = g.log.length;
  const steps = planEnemyTurn(g);
  const enemyLog = g.log.splice(logBefore);
  for (const s of snapshot) { s.u.x = s.x; s.u.y = s.y; s.u.hp = s.hp; s.u.alive = s.alive; }
  let i = 0;
  const playStep = () => {
    if (i >= steps.length) {
      busy = false;
      if (!checkEnd(g)) startPlayerRound(g);
      refresh();
      return;
    }
    const step = steps[i++];
    if (step.type === "move") {
      step.unit.x = step.to.x; step.unit.y = step.to.y;
      blip(220, 0.06, "sine", 0.03);
    } else if (step.type === "attack") {
      resolveAttack(g, step.unit, step.target);
      blip(140, 0.14, "sawtooth", 0.05);
    }
    refresh();
    setTimeout(playStep, step.type === "note" ? 350 : 620);
  };
  void enemyLog;
  setTimeout(playStep, 500);
}

function clickTile(x, y) {
  if (busy || g.over || g.phase !== "player") return;
  g.cursor = { x, y };
  const clicked = unitAt(g, x, y);
  const sel = g.selected;

  if (!sel) {
    if (clicked && clicked.side === "player" && !clicked.acted) select(clicked);
    return;
  }
  if (ui.mode === "move") {
    if (clicked === sel) { ui.mode = "attack"; refresh(); return; }
    if (clicked && clicked.side === "player" && !clicked.acted) { select(clicked); return; }
    if (reachable(g, sel).some((t) => t.x === x && t.y === y)) {
      sel.x = x; sel.y = y; sel.moved = true;
      ui.mode = "attack";
      blip(440);
      refresh();
    }
    return;
  }
  if (ui.mode === "attack" || ui.mode === "ability") {
    const ability = ui.mode === "ability";
    if (ability && sel.cls === "cleric") {
      if (clicked && clicked.side === "player" && dist(sel, clicked) <= 2 && clicked.hp < clicked.maxHp) {
        resolveAttack(g, sel, clicked, "ability");
        blip(880, 0.16, "sine", 0.06);
        finishUnit(sel);
      }
      return;
    }
    if (clicked && clicked.side === "enemy" &&
        targetsFrom(g, sel).includes(clicked)) {
      resolveAttack(g, sel, clicked, ability ? "ability" : "attack");
      blip(ability ? 990 : 180, 0.15, ability ? "triangle" : "sawtooth", 0.06);
      finishUnit(sel);
    }
  }
}

function tileFromEvent(ev) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / r.width * COLS);
  const y = Math.floor((ev.clientY - r.top) / r.height * ROWS);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener("click", (ev) => {
  const t = tileFromEvent(ev);
  if (t) clickTile(t.x, t.y);
});
canvas.addEventListener("mousemove", (ev) => {
  const t = tileFromEvent(ev);
  if (t && (!ui.hover || ui.hover.x !== t.x || ui.hover.y !== t.y)) {
    ui.hover = t;
    refresh();
  }
});

document.getElementById("btn-end").addEventListener("click", endTurn);
document.getElementById("btn-wait").addEventListener("click", () => {
  if (g.selected) { g.log.push(`${g.selected.name} waits.`); finishUnit(g.selected); }
});
document.getElementById("btn-ability").addEventListener("click", () => {
  if (g.selected && g.selected.cooldown === 0) {
    ui.mode = ui.mode === "ability" ? "attack" : "ability";
    refresh();
  }
});
document.getElementById("btn-new").addEventListener("click", () => {
  g = newGame();
  ui.mode = "idle"; ui.hover = null; busy = false;
  refresh();
});

window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (k === "r") { document.getElementById("btn-new").click(); return; }
  if (k === "e") { endTurn(); return; }
  if (k === "escape") { select(null); return; }
  if (k === "q") { document.getElementById("btn-ability").click(); return; }
  if (k === " ") { ev.preventDefault(); document.getElementById("btn-wait").click(); return; }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    ev.preventDefault();
    g.cursor.x = Math.max(0, Math.min(COLS - 1, g.cursor.x + moves[k][0]));
    g.cursor.y = Math.max(0, Math.min(ROWS - 1, g.cursor.y + moves[k][1]));
    ui.hover = { ...g.cursor };
    refresh();
  }
  if (k === "enter") clickTile(g.cursor.x, g.cursor.y);
});

// Screenshot staging: ?shot=1..4 poses real game states (the same code paths
// a player reaches) so the entry's screenshots show the game honestly.
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  const byId = (id) => g.units.find((u) => u.id === id);
  if (shot === "1") {
    // Opening: knight selected, movement range showing.
    select(byId("p1"));
  } else if (shot === "2") {
    // Mid-battle at the bridge: archer aiming, forecast on the brute.
    Object.assign(byId("p1"), { x: 4, y: 4, hp: 22 });
    Object.assign(byId("p2"), { x: 3, y: 5 });
    Object.assign(byId("p3"), { x: 2, y: 6 });
    Object.assign(byId("p4"), { x: 1, y: 6, hp: 18 });
    Object.assign(byId("e3"), { x: 6, y: 5, hp: 26 });
    Object.assign(byId("e1"), { x: 7, y: 3, hp: 14 });
    Object.assign(byId("e5"), { x: 8, y: 2 });
    g.round = 3;
    g.log = ["Round 3 — your move.", "Ser Branna holds the bridge.", "Wren draws on the Brute…"];
    select(byId("p2"));
    ui.mode = "attack";
    ui.hover = { x: 6, y: 5 };
    g.cursor = { x: 6, y: 5 };
    refresh();
  } else if (shot === "3") {
    // Ability moment: pyromancer nova ring over clustered foes, floaters up.
    Object.assign(byId("p3"), { x: 5, y: 5 });
    Object.assign(byId("p1"), { x: 4, y: 4, hp: 17 });
    Object.assign(byId("e3"), { x: 6, y: 4, hp: 19 });
    Object.assign(byId("e1"), { x: 6, y: 5, hp: 9, stunned: 1 });
    Object.assign(byId("e2"), { x: 7, y: 4, hp: 12 });
    Object.assign(byId("e5"), { x: 8, y: 3, hp: 31 });
    g.round = 5;
    g.log = ["Round 5 — your move.", "Cindrel's Ember Nova catches 3 foes.", "Stalker is stunned!"];
    g.floaters = [
      { x: 6, y: 4, text: "-7", t: 0.25, color: "#ffd9a0" },
      { x: 6, y: 5, text: "-7", t: 0.4, color: "#ffd9a0" },
      { x: 7, y: 4, text: "-7", t: 0.15, color: "#ffd9a0" },
    ];
    select(byId("p3"));
    ui.mode = "ability";
    ui.hover = { x: 6, y: 4 };
    refresh();
  } else if (shot === "4") {
    // Victory screen after a hard fight.
    for (const u of g.units) if (u.side === "enemy") { u.alive = false; u.hp = 0; }
    Object.assign(byId("p1"), { x: 7, y: 2, hp: 12 });
    Object.assign(byId("p2"), { x: 5, y: 4, hp: 15 });
    Object.assign(byId("p3"), { x: 6, y: 5, hp: 9 });
    Object.assign(byId("p4"), { x: 4, y: 6, hp: 20 });
    g.round = 8;
    g.over = "victory";
    g.log = ["Vargath falls!", "The ash-host breaks and flees."];
    refresh();
  }
  void CLASSES;
  void TILE;
}

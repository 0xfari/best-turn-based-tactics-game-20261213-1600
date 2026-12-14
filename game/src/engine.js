// Embergrid — rules engine: movement, combat forecasts, abilities, enemy AI.

import { COLS, ROWS, MAP, TERRAIN, CLASSES, ROSTER } from "./data.js";

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[MAP[y][x]];
}

export function newGame() {
  const units = ROSTER.map((r) => {
    const c = CLASSES[r.cls];
    return {
      ...r, hp: c.hp, maxHp: c.hp, acted: false, moved: false,
      stunned: 0, rooted: 0, cooldown: 0, alive: true, flash: 0,
    };
  });
  return {
    units, round: 1, phase: "player", selected: null, cursor: { x: 1, y: 6 },
    log: ["Round 1 — your move. Select a hero (click, or arrows + Enter)."],
    over: null, floaters: [], shake: 0,
  };
}

export const unitAt = (g, x, y) => g.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// Dijkstra over terrain costs; occupied tiles block, enemies block harder
// (you may not pass through them at all), allies may be passed but not shared.
export function reachable(g, unit) {
  const budget = unit.rooted > 0 ? 0 : CLASSES[unit.cls].move;
  const best = new Map([[unit.x + "," + unit.y, 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      const t = tileAt(x, y);
      if (!t || !isFinite(t.cost)) continue;
      const occ = unitAt(g, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const key = x + "," + y;
      if (best.has(key) && best.get(key) <= cost) continue;
      best.set(key, cost);
      frontier.push({ x, y, cost });
    }
  }
  const tiles = [];
  for (const key of best.keys()) {
    const [x, y] = key.split(",").map(Number);
    if (unitAt(g, x, y) && !(x === unit.x && y === unit.y)) continue;
    tiles.push({ x, y });
  }
  return tiles;
}

// Tiles a unit could strike from a given position (its weapon range ring).
export function strikeTiles(unit, from = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi) out.push({ x, y });
  }
  return out;
}

export function targetsFrom(g, unit, from = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  return g.units.filter((u) => u.alive && u.side !== unit.side &&
    dist(from, u) >= lo && dist(from, u) <= hi);
}

// The forecast the player sees before committing: damage, hit chance, and
// whether the defender would counter. Terrain explains every modifier.
export function forecast(g, attacker, defender, from = attacker) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const highBonus = tileAt(from.x, from.y)?.high || 0;
  const cover = tileAt(defender.x, defender.y)?.cover || 0;
  const damage = Math.max(1, a.atk + highBonus - d.def);
  const hit = Math.max(30, Math.min(100, 90 - cover + (highBonus ? 5 : 0)));
  const [lo, hi] = d.range;
  const dd = dist(defender, from);
  const counter = dd >= lo && dd <= hi && defender.stunned === 0
    ? Math.max(1, d.atk - a.def) : 0;
  return { damage, hit, counter, cover, highBonus, lethal: damage >= defender.hp };
}

function hurt(g, unit, amount, label) {
  unit.hp -= amount;
  unit.flash = 1;
  g.floaters.push({ x: unit.x, y: unit.y, text: label, t: 0, color: amount > 0 ? "#ffd9a0" : "#bfe8b0" });
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
    g.log.push(`${unit.name} falls!`);
    g.floaters.push({ x: unit.x, y: unit.y, text: "FALLEN", t: 0, color: "#ff7a6a" });
  }
}

// Resolve one attack (or ability) and any counter. rng is injectable so the
// screenshot staging can force outcomes; play uses Math.random.
export function resolveAttack(g, attacker, defender, mode = "attack", rng = Math.random) {
  const fc = forecast(g, attacker, defender);
  const cls = CLASSES[attacker.cls];
  if (mode === "ability") {
    attacker.cooldown = cls.ability.cooldown;
    if (attacker.cls === "cleric") {
      const healed = Math.min(12, defender.maxHp - defender.hp);
      defender.hp += healed;
      g.floaters.push({ x: defender.x, y: defender.y, text: "+" + healed, t: 0, color: "#bfe8b0" });
      g.log.push(`${attacker.name} mends ${defender.name} for ${healed}.`);
      return;
    }
    if (attacker.cls === "knight") {
      hurt(g, defender, 6, "-6");
      if (defender.alive) { defender.stunned = 1; g.log.push(`${attacker.name} shield-bashes ${defender.name} — stunned!`); }
      return;
    }
    if (attacker.cls === "archer") {
      hurt(g, defender, Math.max(1, fc.damage - 3), "-" + Math.max(1, fc.damage - 3));
      if (defender.alive) { defender.rooted = 1; g.log.push(`${attacker.name} pins ${defender.name} in place.`); }
      return;
    }
    if (attacker.cls === "mage") {
      const caught = g.units.filter((u) => u.alive && u.side !== attacker.side && dist(u, defender) <= 1);
      for (const u of caught) hurt(g, u, 7, "-7");
      g.log.push(`${attacker.name}'s Ember Nova catches ${caught.length} foe${caught.length === 1 ? "" : "s"}.`);
      g.shake = 6;
      return;
    }
  }
  if (rng() * 100 < fc.hit) {
    hurt(g, defender, fc.damage, "-" + fc.damage);
    g.log.push(`${attacker.name} hits ${defender.name} for ${fc.damage}${fc.cover ? ` (cover ${fc.cover}%)` : ""}.`);
    g.shake = Math.max(g.shake, 3);
  } else {
    g.floaters.push({ x: defender.x, y: defender.y, text: "MISS", t: 0, color: "#cfd8e8" });
    g.log.push(`${attacker.name} misses ${defender.name} — ${fc.cover ? "the " + tileAt(defender.x, defender.y).name + " spoils the shot" : "the blow goes wide"} (${fc.hit}% to hit).`);
  }
  if (defender.alive && fc.counter > 0) {
    hurt(g, attacker, fc.counter, "-" + fc.counter);
    g.log.push(`${defender.name} counters for ${fc.counter}.`);
  }
}

export function checkEnd(g) {
  const heroes = g.units.some((u) => u.alive && u.side === "player");
  const foes = g.units.some((u) => u.alive && u.side === "enemy");
  if (!foes) g.over = "victory";
  else if (!heroes) g.over = "defeat";
  return g.over;
}

// Enemy AI: each foe picks the reachable tile + target that maximises
// expected damage, preferring kills and soft targets, avoiding counters it
// cannot afford. Returns a list of animated steps for the UI to play back.
export function planEnemyTurn(g) {
  const steps = [];
  const foes = g.units.filter((u) => u.alive && u.side === "enemy")
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  for (const foe of foes) {
    if (!foe.alive || checkEnd(g)) break;
    if (foe.stunned > 0) {
      foe.stunned--;
      steps.push({ type: "note", text: `${foe.name} is stunned and loses its turn.` });
      g.log.push(`${foe.name} is stunned and loses its turn.`);
      continue;
    }
    let best = null;
    for (const tile of reachable(g, foe)) {
      for (const target of targetsFrom(g, foe, tile)) {
        const fc = forecast(g, foe, target, tile);
        let score = fc.damage * fc.hit / 100;
        if (fc.lethal) score += 25;
        if (target.cls === "cleric" || target.cls === "mage") score += 4;
        score -= fc.counter * 0.6;
        score -= tileAt(tile.x, tile.y).cover * -0.05; // prefer cover
        if (!best || score > best.score) best = { tile, target, score };
      }
    }
    if (!best) {
      // No one in reach: advance toward the nearest hero.
      const heroes = g.units.filter((u) => u.alive && u.side === "player");
      if (!heroes.length) break;
      let tile = { x: foe.x, y: foe.y }, bd = Infinity;
      for (const t of reachable(g, foe)) {
        const d = Math.min(...heroes.map((h) => dist(t, h)));
        if (d < bd) { bd = d; tile = t; }
      }
      steps.push({ type: "move", unit: foe, to: tile });
      foe.x = tile.x; foe.y = tile.y;
      continue;
    }
    steps.push({ type: "move", unit: foe, to: best.tile });
    foe.x = best.tile.x; foe.y = best.tile.y;
    steps.push({ type: "attack", unit: foe, target: best.target });
    resolveAttack(g, foe, best.target);
    checkEnd(g);
  }
  for (const u of g.units) {
    if (u.rooted > 0 && u.side === "enemy") u.rooted--;
    if (u.cooldown > 0) u.cooldown--;
  }
  return steps;
}

export function startPlayerRound(g) {
  g.round++;
  g.phase = "player";
  for (const u of g.units) {
    if (u.side !== "player") continue;
    u.acted = u.stunned > 0;
    if (u.stunned > 0) { u.stunned--; g.log.push(`${u.name} is stunned this round.`); }
    u.moved = false;
  }
  g.log.push(`Round ${g.round} — your move.`);
}

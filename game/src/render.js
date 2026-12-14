// Embergrid — canvas board rendering and the sidebar panels.

import { COLS, ROWS, MAP, TERRAIN, CLASSES } from "./data.js";
import { tileAt, reachable, strikeTiles, forecast, unitAt } from "./engine.js";

export const TILE = 72;
export const W = COLS * TILE;
export const H = ROWS * TILE;

// Deterministic per-tile speckle so the board looks hand-painted, not flat.
function speckle(x, y, n) {
  let s = (x * 73856093) ^ (y * 19349663) ^ (n * 83492791);
  s = (s ^ (s >> 13)) >>> 0;
  return (s % 1000) / 1000;
}

function drawTerrain(ctx, x, y) {
  const ch = MAP[y][x];
  const t = TERRAIN[ch];
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = t.base;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = t.fleck;
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + speckle(x, y, i) * (TILE - 14);
    const sy = py + 6 + speckle(y, x, i + 9) * (TILE - 14);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 3 + speckle(x, y, i + 3) * 5, 2 + speckle(x, y, i + 5) * 3, 0, 0, 7);
    ctx.fill();
  }
  if (ch === "F") { // emberwood: dark pines with glowing tips
    for (let i = 0; i < 3; i++) {
      const tx = px + 16 + i * 20 + speckle(x, y, i) * 6;
      const ty = py + 52 - (i % 2) * 14;
      ctx.fillStyle = "#1d3524";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 34); ctx.lineTo(tx - 11, ty); ctx.lineTo(tx + 11, ty);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffb35c";
      ctx.beginPath(); ctx.arc(tx, ty - 34, 2.4, 0, 7); ctx.fill();
    }
  } else if (ch === "H") { // cinder hill: stacked contour arcs
    ctx.strokeStyle = "rgba(46,34,18,.55)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE + 6, 16 + i * 13, Math.PI, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "#ff9a4c";
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + 20, 3, 0, 7); ctx.fill();
  } else if (ch === "~") { // meltwater: bright ripples
    ctx.strokeStyle = "rgba(170,220,245,.7)";
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 6) {
        const yy = wy + Math.sin((wx + x * 30 + i * 17) / 9) * 3;
        wx === 0 ? ctx.moveTo(px + wx, yy) : ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  } else if (ch === "R") { // broken ruin: fallen columns
    ctx.fillStyle = "#8d847e";
    ctx.fillRect(px + 10, py + 14, 9, 40);
    ctx.fillRect(px + 44, py + 26, 9, 28);
    ctx.fillStyle = "#a39a92";
    ctx.fillRect(px + 7, py + 10, 15, 7);
    ctx.fillRect(px + 24, py + 50, 26, 8);
  } else if (ch === "B") { // stone bridge planks
    ctx.strokeStyle = "rgba(60,45,28,.6)";
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(px, py + i * 18); ctx.lineTo(px + TILE, py + i * 18); ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgba(10,12,10,.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, g, u, time) {
  const c = CLASSES[u.cls];
  const cx = u.x * TILE + TILE / 2;
  const bob = u.side === "player" && !u.acted && g.phase === "player"
    ? Math.sin(time / 320 + u.x) * 2.2 : 0;
  const cy = u.y * TILE + TILE / 2 + bob;
  const dim = u.side === "player" && u.acted;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.45;
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 22, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === "player" ? "#ffd76a" : "#ff6a5e";
  ctx.lineWidth = g.selected === u ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 23, 24, 8, 0, 0, 7); ctx.stroke();
  const grad = ctx.createLinearGradient(cx, cy - 26, cx, cy + 24);
  grad.addColorStop(0, c.color);
  grad.addColorStop(1, c.dark);
  ctx.fillStyle = u.flash > 0 ? "#fff2e0" : grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 28);
  ctx.quadraticCurveTo(cx + 20, cy - 18, cx + 17, cy + 22);
  ctx.quadraticCurveTo(cx, cy + 28, cx - 17, cy + 22);
  ctx.quadraticCurveTo(cx - 20, cy - 18, cx, cy - 28);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(20,14,8,.85)";
  ctx.font = "bold 25px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(c.glyph, cx, cy - 4);
  ctx.font = "bold 13px system-ui, sans-serif";
  if (u.stunned > 0) { ctx.fillStyle = "#ffe28a"; ctx.fillText("✷ stunned", cx, cy - 38); }
  if (u.rooted > 0) { ctx.fillStyle = "#a8e08a"; ctx.fillText("⚓ rooted", cx, cy - 38); }
  ctx.restore();
  const bw = 46, bx = cx - bw / 2, by = u.y * TILE + TILE - 13;
  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = frac > 0.5 ? "#7fc46a" : frac > 0.25 ? "#e8b64c" : "#e05a4c";
  ctx.fillRect(bx, by, bw * frac, 7);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, by + 3.5);
}

export function drawBoard(ctx, g, ui, time) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    g.shake *= 0.82;
    if (g.shake < 0.3) g.shake = 0;
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, x, y);

  const sel = g.selected;
  if (sel && g.phase === "player" && !g.over) {
    if (ui.mode === "move") {
      for (const t of reachable(g, sel)) {
        ctx.fillStyle = "rgba(110,190,255,.34)";
        ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = "rgba(170,220,255,.8)";
        ctx.strokeRect(t.x * TILE + 3.5, t.y * TILE + 3.5, TILE - 7, TILE - 7);
      }
    }
    if (ui.mode === "attack" || ui.mode === "ability") {
      for (const t of strikeTiles(sel)) {
        ctx.fillStyle = ui.mode === "ability" ? "rgba(255,190,90,.48)" : "rgba(255,80,70,.48)";
        ctx.fillRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    if (ui.hover) {
      const foe = unitAt(g, ui.hover.x, ui.hover.y);
      if (foe && foe.side !== sel.side) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.strokeRect(foe.x * TILE + 2, foe.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
  }
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(g.cursor.x * TILE + 5, g.cursor.y * TILE + 5, TILE - 10, TILE - 10);
  ctx.setLineDash([]);

  const sorted = [...g.units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const u of sorted) { drawUnit(ctx, g, u, time); if (u.flash > 0) u.flash -= 0.06; }

  g.floaters = g.floaters.filter((f) => f.t < 1);
  for (const f of g.floaters) {
    f.t += 0.016;
    ctx.globalAlpha = 1 - f.t * f.t;
    ctx.fillStyle = f.color;
    ctx.font = "bold 21px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,.7)";
    ctx.lineWidth = 4;
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 16 - f.t * 34;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillText(f.text, fx, fy);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (g.over) {
    ctx.fillStyle = "rgba(8,8,14,.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = g.over === "victory" ? "#ffd76a" : "#ff8a7a";
    ctx.font = "bold 64px Georgia, serif";
    ctx.fillText(g.over === "victory" ? "THE EMBER ENDURES" : "THE EMBER DIES", W / 2, H / 2 - 30);
    ctx.fillStyle = "#e8e2d0";
    ctx.font = "21px Georgia, serif";
    ctx.fillText(
      g.over === "victory"
        ? `Vargath's host is broken in ${g.round} rounds. The valley keeps its fire.`
        : "The ash-host takes the valley. The last light gutters out.",
      W / 2, H / 2 + 14);
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillStyle = "#b8c0d0";
    ctx.fillText("Press R or the New Battle button to play again", W / 2, H / 2 + 52);
  }
}

// ---- sidebar -------------------------------------------------------------

const el = (id) => document.getElementById(id);

export function renderSidebar(g, ui) {
  el("round-label").textContent =
    `Round ${g.round} · ${g.over ? (g.over === "victory" ? "Victory" : "Defeat") : g.phase === "player" ? "Your turn" : "Enemy turn"}`;

  const order = [...g.units].filter((u) => u.alive).sort((a, b) =>
    (a.side === b.side ? CLASSES[b.cls].spd - CLASSES[a.cls].spd : a.side === "player" ? -1 : 1));
  el("turn-order").innerHTML = order.map((u) => {
    const c = CLASSES[u.cls];
    const done = u.side === "player" && u.acted;
    return `<div class="order-row ${u.side} ${done ? "done" : ""} ${g.selected === u ? "sel" : ""}">
      <span class="order-glyph" style="background:${c.dark};color:${c.color}">${c.glyph}</span>
      <span class="order-name">${u.name}</span>
      <span class="order-hp">${u.hp} HP</span></div>`;
  }).join("");

  const card = el("unit-card");
  const sel = g.selected;
  const hoverUnit = ui.hover ? unitAt(g, ui.hover.x, ui.hover.y) : null;
  if (sel) {
    const c = CLASSES[sel.cls];
    const t = tileAt(sel.x, sel.y);
    let html = `<div class="card-title"><span style="color:${c.color}">${c.glyph}</span> ${sel.name}
      <span class="card-class">${c.title}</span></div>
      <div class="card-stats">HP ${sel.hp}/${sel.maxHp} · Move ${c.move} · Range ${c.range[0]}–${c.range[1]}
      · ATK ${c.atk} · DEF ${c.def}</div>
      <div class="card-terrain">Standing on ${t.name}${t.cover ? ` — ${t.cover}% cover` : ""}${t.high ? ` — +${t.high} ATK high ground` : ""}</div>
      <div class="card-ability"><b>${c.ability.name}</b>${sel.cooldown > 0 ? ` (ready in ${sel.cooldown})` : ""}: ${c.ability.desc}</div>`;
    if (hoverUnit && hoverUnit.side !== sel.side && (ui.mode === "attack" || ui.mode === "ability")) {
      const fc = forecast(g, sel, hoverUnit);
      html += `<div class="forecast">⚔ ${sel.name} → ${hoverUnit.name}: <b>${fc.damage} dmg</b>,
        <b>${fc.hit}%</b> to hit${fc.cover ? ` (cover −${fc.cover}%)` : ""}${fc.highBonus ? " (high ground +2)" : ""}
        ${fc.lethal ? " · <b class='lethal'>LETHAL</b>" : ""}
        ${fc.counter ? `<br>Counter: ${fc.counter} dmg back` : "<br>No counter"}</div>`;
    } else if (ui.mode === "move") {
      html += `<div class="card-hint">Blue tiles: where ${sel.name} can move. Click one, or click ${sel.name} to stay.</div>`;
    } else if (ui.mode === "attack") {
      html += `<div class="card-hint">Red tiles: weapon range. Hover a foe for the forecast, click to strike. Wait ends the turn.</div>`;
    }
    card.innerHTML = html;
  } else if (hoverUnit) {
    const c = CLASSES[hoverUnit.cls];
    const t = tileAt(hoverUnit.x, hoverUnit.y);
    card.innerHTML = `<div class="card-title"><span style="color:${c.color}">${c.glyph}</span> ${hoverUnit.name}
      <span class="card-class">${c.title} · ${hoverUnit.side === "player" ? "hero" : "ash-host"}</span></div>
      <div class="card-stats">HP ${hoverUnit.hp}/${hoverUnit.maxHp} · Move ${c.move} · Range ${c.range[0]}–${c.range[1]} · ATK ${c.atk} · DEF ${c.def}</div>
      <div class="card-terrain">On ${t.name}${t.cover ? ` — ${t.cover}% cover` : ""}</div>`;
  } else {
    card.innerHTML = `<div class="card-hint">Select a hero to move and strike. Forest and ruins give cover,
      hills grant +2 ATK, meltwater blocks the way — the bridge is the crossing.</div>`;
  }

  el("log").innerHTML = g.log.slice(-7).map((l) => `<div>${l}</div>`).join("");
  el("btn-end").disabled = g.phase !== "player" || !!g.over;
  el("btn-ability").disabled = !(sel && ui.mode === "attack" && sel.cooldown === 0);
  el("btn-wait").disabled = !(sel && ui.mode === "attack");
  el("btn-ability").textContent = sel
    ? `✦ ${CLASSES[sel.cls].ability.name}${sel.cooldown > 0 ? ` (${sel.cooldown})` : ""}` : "✦ Ability";
}

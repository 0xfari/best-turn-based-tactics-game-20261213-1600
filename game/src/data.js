// Embergrid — static game data: terrain, unit classes, the map, the rosters.

export const COLS = 10;
export const ROWS = 8;

// Terrain keyed by the map characters below.
// cost: movement points to enter (Infinity = impassable)
// cover: hit-chance penalty for attacks against a unit standing here
// high: attack bonus granted to a unit standing here
export const TERRAIN = {
  ".": { name: "Ashen Plain", cost: 1, cover: 0, high: 0, base: "#3d4a3a", fleck: "#4a5a44" },
  "F": { name: "Emberwood", cost: 2, cover: 20, high: 0, base: "#2c4632", fleck: "#3a5c40" },
  "H": { name: "Cinder Hill", cost: 2, cover: 10, high: 2, base: "#6b5a3e", fleck: "#7d6a4a" },
  "~": { name: "Meltwater", cost: Infinity, cover: 0, high: 0, base: "#274b63", fleck: "#32617f" },
  "R": { name: "Broken Ruin", cost: 1, cover: 25, high: 0, base: "#57504e", fleck: "#6a625e" },
  "B": { name: "Stone Bridge", cost: 1, cover: 0, high: 0, base: "#7a6a55", fleck: "#8a7a62" },
};

// One string per row, one character per tile.
export const MAP = [
  "....FF....",
  ".FF....HH.",
  ".F..~~..H.",
  "...R~~.FF.",
  ".H.BB...F.",
  ".H..~~.RR.",
  "..FF~~....",
  "....FF..R.",
];

export const CLASSES = {
  knight: {
    title: "Knight", glyph: "♞", hp: 30, move: 4, range: [1, 1], atk: 11, def: 4, spd: 5,
    ability: { name: "Shield Bash", desc: "Strike for 6 and stun: the target loses its next turn.", cooldown: 3 },
    color: "#e8b64c", dark: "#8a6420",
  },
  archer: {
    title: "Archer", glyph: "➶", hp: 20, move: 4, range: [2, 3], atk: 10, def: 2, spd: 8,
    ability: { name: "Pinning Shot", desc: "A shot that roots the target in place next turn.", cooldown: 3 },
    color: "#7fc46a", dark: "#3f7031",
  },
  mage: {
    title: "Pyromancer", glyph: "✦", hp: 18, move: 3, range: [1, 2], atk: 13, def: 1, spd: 6,
    ability: { name: "Ember Nova", desc: "Blast every enemy beside the target for 7.", cooldown: 4 },
    color: "#e06a4c", dark: "#8a3520",
  },
  cleric: {
    title: "Cleric", glyph: "✚", hp: 22, move: 4, range: [1, 2], atk: 7, def: 2, spd: 7,
    ability: { name: "Mend", desc: "Heal an ally in range for 12 instead of attacking.", cooldown: 2 },
    color: "#e8e2d0", dark: "#8a8270",
  },
  brute: {
    title: "Ash Brute", glyph: "♜", hp: 34, move: 3, range: [1, 1], atk: 12, def: 3, spd: 3,
    ability: { name: "—", desc: "", cooldown: 99 },
    color: "#b04a5a", dark: "#5f2430",
  },
  stalker: {
    title: "Gloom Stalker", glyph: "♝", hp: 20, move: 5, range: [1, 1], atk: 10, def: 2, spd: 9,
    ability: { name: "—", desc: "", cooldown: 99 },
    color: "#9a6ac4", dark: "#4e3370",
  },
  hexer: {
    title: "Hexer", glyph: "☾", hp: 18, move: 3, range: [2, 3], atk: 11, def: 1, spd: 6,
    ability: { name: "—", desc: "", cooldown: 99 },
    color: "#4ca8b0", dark: "#24555c",
  },
  warlord: {
    title: "Cinder Warlord", glyph: "♛", hp: 40, move: 4, range: [1, 2], atk: 13, def: 4, spd: 5,
    ability: { name: "—", desc: "", cooldown: 99 },
    color: "#d43a3a", dark: "#6e1a1a",
  },
};

// side: "player" units are yours; "enemy" units are run by the AI.
export const ROSTER = [
  { id: "p1", cls: "knight", name: "Ser Branna", side: "player", x: 1, y: 6 },
  { id: "p2", cls: "archer", name: "Wren", side: "player", x: 0, y: 4 },
  { id: "p3", cls: "mage", name: "Cindrel", side: "player", x: 2, y: 7 },
  { id: "p4", cls: "cleric", name: "Mother Sable", side: "player", x: 0, y: 7 },
  { id: "e1", cls: "stalker", name: "Stalker", side: "enemy", x: 8, y: 1 },
  { id: "e2", cls: "hexer", name: "Hexer", side: "enemy", x: 9, y: 3 },
  { id: "e3", cls: "brute", name: "Brute", side: "enemy", x: 7, y: 4 },
  { id: "e4", cls: "stalker", name: "Stalker", side: "enemy", x: 9, y: 6 },
  { id: "e5", cls: "warlord", name: "Vargath", side: "enemy", x: 8, y: 0 },
];

export const OBJECTIVE = "Defeat Vargath and his ash-host. If every hero falls, the ember dies.";

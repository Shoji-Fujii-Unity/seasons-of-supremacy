'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'i18n.js'), 'utf8'), sandbox);
const dictionaries = sandbox.window.SOV_I18N;
const base = Object.keys(dictionaries.ja).sort();
let failed = false;

for (const lang of ['en', 'zh']) {
  const keys = Object.keys(dictionaries[lang]).sort();
  const missing = base.filter((key) => !keys.includes(key));
  const extra = keys.filter((key) => !base.includes(key));
  if (missing.length || extra.length) {
    failed = true;
    console.error(lang, { missing, extra });
  }
}

const code = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const used = [...code.matchAll(/\bt\("([A-Za-z0-9_]+)"/g)].map((match) => match[1]);
const missing = [...new Set(used.filter((key) => !key.endsWith('_') && !(key in dictionaries.ja)))];
if (missing.length) { failed = true; console.error('Missing literal translation keys:', missing); }

const requiredKeys = [
  'faction_yan', 'faction_han', 'faction_zhao', 'faction_wei',
  'bonus_yan', 'bonus_han', 'bonus_zhao', 'bonus_wei',
  'city_ji', 'city_handan', 'city_daliang', 'max_level', 'action_maxed', 'city_full', 'target_full',
  'aria_title', 'aria_strategy', 'aria_battle', 'aria_map', 'aria_battlefield',
  'build_tag', 'lang_badge', 'seal_char', 'compass_label', 'compass_n',
  'map_yellow_river', 'map_yangtze_river', 'map_east_sea', 'map_bohai'
];
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ariaKeys = [...html.matchAll(/data-i18n-aria-label="([A-Za-z0-9_]+)"/g)].map((match) => match[1]);
const textKeys = [...html.matchAll(/data-i18n="([A-Za-z0-9_]+)"/g)].map((match) => match[1]);
for (const lang of ['ja', 'en', 'zh']) {
  const missingRequired = [...new Set([...requiredKeys, ...ariaKeys, ...textKeys])].filter((key) => !(key in dictionaries[lang]));
  if (missingRequired.length) {
    failed = true;
    console.error(lang, 'missing required game keys:', missingRequired);
  }
}

// Language purity checks: ensure no mixed English/typos slipped into ja/zh
const badJa = Object.entries(dictionaries.ja).filter(([k, v]) => /\b(ON|OFF|HP|localStorage)\b/.test(v));
if (badJa.length) { failed = true; console.error('Unexpected mixed English in ja:', badJa); }
const badZh = Object.entries(dictionaries.zh).filter(([k, v]) => /(保在此|市街|localStorage|\bON\b|\bOFF\b)/.test(v));
if (badZh.length) { failed = true; console.error('Unexpected typo or mixed language in zh:', badZh); }
const badEn = Object.entries(dictionaries.en).filter(([k, v]) => /[\u3040-\u30ff\u4e00-\u9fff]|STATE CRAFT|localStorage/.test(v));
if (badEn.length) { failed = true; console.error('Unexpected mixed language/typo in en:', badEn); }

const factionBlock = code.match(/const FACTION_IDS = \[([\s\S]*?)\];/);
const cityBlock = code.match(/const CITY_DEFS = \[([\s\S]*?)\n  \];/);
const factionIds = factionBlock ? [...factionBlock[1].matchAll(/"([a-z]+)"/g)].map((match) => match[1]) : [];
const cityIds = cityBlock ? [...cityBlock[1].matchAll(/\bid: "([a-z]+)"/g)].map((match) => match[1]) : [];
if (factionIds.length !== 7 || !['qin', 'chu', 'qi', 'yan', 'han', 'zhao', 'wei'].every((id) => factionIds.includes(id))) {
  failed = true;
  console.error('Expected all seven Warring States factions:', factionIds);
}
if (cityIds.length !== 10) {
  failed = true;
  console.error('Expected ten campaign cities:', cityIds);
}

// Verify all 10 cities are connected by EDGES and have safe minimum spacing
const edgeBlock = code.match(/const EDGES = \[([\s\S]*?)\n  \];/);
const edges = edgeBlock ? [...edgeBlock[1].matchAll(/\["([a-z]+)",\s*"([a-z]+)"\]/g)].map((m) => [m[1], m[2]]) : [];
const adj = new Map(cityIds.map((id) => [id, new Set()]));
for (const [a, b] of edges) {
  if (!adj.has(a) || !adj.has(b)) { failed = true; console.error('Edge references unknown city:', a, b); }
  else { adj.get(a).add(b); adj.get(b).add(a); }
}
const visited = new Set([cityIds[0]]);
const queue = [cityIds[0]];
while (queue.length) {
  const cur = queue.shift();
  for (const nxt of adj.get(cur) || []) {
    if (!visited.has(nxt)) { visited.add(nxt); queue.push(nxt); }
  }
}
if (visited.size !== cityIds.length) {
  failed = true;
  console.error('Strategy map graph is disconnected! Visited:', visited.size, 'of', cityIds.length);
}

const coords = cityBlock ? [...cityBlock[1].matchAll(/\bid: "([a-z]+)",\s*x:\s*(\d+),\s*y:\s*(\d+)/g)].map((m) => ({
  id: m[1], x: Number(m[2]), y: Number(m[3])
})) : [];
for (let i = 0; i < coords.length; i++) {
  for (let j = i + 1; j < coords.length; j++) {
    const d = Math.hypot(coords[i].x - coords[j].x, coords[i].y - coords[j].y);
    if (d < 68) {
      failed = true;
      console.error('Cities too close on map:', coords[i].id, coords[j].id, Math.round(d));
    }
  }
}

// Verify all BATTLE_MAPS are 8x12 and leave all spawn & camp tiles clear ('.')
const battleMapsBlock = code.match(/const BATTLE_MAPS = \{([\s\S]*?)\n  \};/);
const mapMatches = battleMapsBlock ? [...battleMapsBlock[1].matchAll(/([a-z]+):\s*\[\s*((?:"[^"]+",?\s*)+)\]/g)] : [];
const requiredClear = [[0,3],[11,4],[1,2],[1,3],[1,4],[1,5],[2,2],[2,5],[10,2],[10,3],[10,4],[10,5],[9,2],[9,5]];
if (mapMatches.length !== 4) {
  failed = true;
  console.error('Expected 4 regional battle maps, found:', mapMatches.length);
}
for (const m of mapMatches) {
  const name = m[1];
  const rows = [...m[2].matchAll(/"([^"]+)"/g)].map((r) => r[1]);
  if (rows.length !== 8 || rows.some((r) => r.length !== 12)) {
    failed = true;
    console.error('Invalid battlefield dimensions:', name);
    continue;
  }
  for (const [x, y] of requiredClear) {
    if (rows[y][x] !== '.') {
      failed = true;
      console.error('Battlefield spawn/camp blocked:', name, x, y, rows[y][x]);
    }
  }
}

console.log('Translation keys:', base.length, 'per language');
console.log('Literal keys used by game:', new Set(used).size);
console.log('Connected cities:', visited.size, '| Roads:', edges.length);
if (failed) process.exit(1);
console.log('All validation checks passed.');
